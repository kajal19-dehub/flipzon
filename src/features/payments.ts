import { createHmac, timingSafeEqual } from 'crypto'
import { db, demo, ensure, Tx, money, Problem } from '@/lib/db'
import { Actor, Input, allow, email } from './auth'
import { adjust } from './catalog'
import { delivery, quote } from './shopping'
import { guestLines, guestOwner, rememberReservation, type Owner } from './guest'
import { mail } from './mail'
import { z } from 'zod'
import { Prisma } from '@prisma/client'
export function paymentMode() {
  const {
    RAZORPAY_KEY_ID: id,
    RAZORPAY_KEY_SECRET: secret,
    RAZORPAY_WEBHOOK_SECRET: hook,
  } = process.env
  if (id || secret || hook)
    return id?.startsWith('rzp_test_') && secret && hook ? 'test' : 'disabled'
  return demo ? 'demo' : 'disabled'
}
export function signature(payload: string | Buffer, hex: string, secret?: string) {
  if (!secret || !hex || !/^[0-9a-f]{64}$/.test(hex)) return false
  return timingSafeEqual(
    createHmac('sha256', secret).update(payload).digest(),
    Buffer.from(hex, 'hex'),
  )
}
class OrderAccessDenied extends Problem {}
export async function provider(path: string, body?: object, refundKey?: string) {
  ensure(paymentMode() === 'test', 'Configure all Razorpay test credentials')
  const auth = Buffer.from(
    process.env.RAZORPAY_KEY_ID + ':' + process.env.RAZORPAY_KEY_SECRET,
  ).toString('base64')
  const res = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Basic ' + auth,
      'Content-Type': 'application/json',
      ...(refundKey ? { 'X-Refund-Idempotency': refundKey } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
  if (path === 'orders' && body && !res.ok) {
    const error = await res.json().catch(() => null)
    if (
      res.status === 401 ||
      res.status === 403 ||
      (res.status === 400 && error?.error?.description === 'Access Denied')
    ) {
      console.warn(
        res.status === 400
          ? 'Razorpay Orders access denied. Check outbound IP restrictions with Razorpay Support.'
          : 'Razorpay denied order creation. Check Test Mode credentials and account access.',
        res.status,
      )
      throw new OrderAccessDenied('Razorpay could not start this payment. Your cart is saved.')
    }
  }
  ensure(res.ok, 'Razorpay could not confirm. Retry reconciliation.')
  return res.json()
}
export async function serial<T>(fn: (t: Tx) => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await db.$transaction(fn, { isolationLevel: 'Serializable', timeout: 15000 })
    } catch (e) {
      if (
        i >= 3 ||
        !(e instanceof Prisma.PrismaClientKnownRequestError) ||
        !['P2034', 'P2002'].includes(e.code)
      )
        throw e
    }
  }
}
type GuestCart = { guestHash: string; lines: Awaited<ReturnType<typeof guestLines>> }
export async function reserve(cart: string | GuestCart, d: Input) {
  const owner = typeof cart === 'string' ? { userId: cart } : { guestHash: cart.guestHash }
  const attempt = z.uuid().parse(d.attempt)
  return serial(async (t) => {
    const existing = await t.purchase.findUnique({ where: { attempt } })
    if (existing) {
      ensure(
        typeof cart === 'string' ? existing.userId === cart : existing.guestHash === cart.guestHash,
      )
      return existing
    }
    ensure(
      !(await t.purchase.findFirst({ where: { ...owner, status: 'pending' } })),
      'Resume or cancel your pending payment in the cart.',
    )
    const a =
      typeof cart === 'string' && d.address
        ? await t.address.findFirst({ where: { id: d.address, userId: cart } })
        : delivery.parse(d)
    ensure(a, 'Select your delivery address.')
    const guestEmail = typeof cart === 'string' ? null : email.parse(d.email)
    const { parcels, subtotal, ...totals } = await quote(
      t,
      typeof cart === 'string' ? cart : cart.lines,
      d.code,
    )
    ensure(
      subtotal > 0 && Number(d.expected) === totals.total,
      'Your total changed. Review checkout.',
    )
    const order = await t.purchase.create({
      data: {
        ...totals,
        ...owner,
        guestEmail,
        attempt,
        expires: new Date(Date.now() + 15 * 60000),
        destination: [a.name, a.street, a.city, a.state, a.pin, a.phone].join(', '),
      },
    })
    for (const { amount, storeId, lines, fee } of parcels) {
      await t.parcel.create({
        data: {
          amount,
          storeId,
          fee,
          purchaseId: order.id,
          lines: { create: lines },
          events: { create: { status: 'reserved' } },
        },
      })
      for (const l of lines) await adjust(t, l.variantId, -l.qty, 'Reserve ' + order.id)
    }
    return order
  })
}
const include = {
  user: true,
  parcels: { include: { lines: true, store: { include: { owner: true } } } },
}
type CloseReason = 'timeout' | 'access-denied' | 'cancel'
export function expire(id: string, reason: Exclude<CloseReason, 'cancel'> = 'timeout') {
  return closePending(id, reason)
}

// Check the gateway outside the transaction, then recheck ownership, status
// and the exact provider order inside the stock-release transaction.
async function closePending(id: string, reason: CloseReason, owner?: Owner) {
  const where = { id, ...owner }
  const current = await db.purchase.findFirst({ where })
  ensure(current)
  if (current.status !== 'pending') return current.status
  if (reason === 'timeout' && current.expires > new Date()) return 'pending'
  if (reason === 'access-denied' && current.provider) return 'pending'
  let safeToRelease = true
  if (current.provider) {
    try {
      const attempts = await reconcile(id)
      safeToRelease = attempts.every((p) => p.status === 'failed' && !p.captured)
    } catch {
      throw new Problem(
        'Could not verify this payment with Razorpay. Check payment status and try again.',
      )
    }
  }
  return serial(async (t) => {
    const order = await t.purchase.findFirst({
      where,
      include: { parcels: { include: { lines: true } } },
    })
    ensure(order)
    if (order.status !== 'pending') return order.status
    ensure(
      !order.payment && order.provider === current.provider && safeToRelease,
      'Razorpay is still processing this payment. Check its status before trying again.',
    )
    if (reason === 'timeout' && order.expires > new Date()) return 'pending'
    const status = reason === 'cancel' ? 'cancelled' : 'expired'
    await t.purchase.update({ where: { id }, data: { status } })
    for (const parcel of order.parcels) {
      await t.parcel.update({
        where: { id: parcel.id },
        data: { status, events: { create: { status } } },
      })
      for (const line of parcel.lines) await adjust(t, line.variantId, line.qty, 'Release ' + id)
    }
    return status
  })
}
const payment = z.object({
  id: z.string().regex(/^pay_\w+$/),
  order_id: z.string(),
  status: z.string(),
  amount: z.number().int(),
  currency: z.literal('INR'),
  captured: z.boolean().optional(),
})
type Payment = z.infer<typeof payment>
export async function settle(id: string, key: string, p?: Payment) {
  return serial(async (t) => {
    const order = await t.purchase.findUniqueOrThrow({ where: { id }, include })
    if (p)
      ensure(
        order.provider === p.order_id && p.amount === order.total && p.currency === 'INR',
        'Payment mismatch',
      )
    else ensure(paymentMode() === 'demo' && !order.provider)
    if (await t.paymentEvent.findUnique({ where: { key } })) return
    await t.paymentEvent.create({ data: { purchaseId: id, key, status: p?.status || 'demo' } })
    if (p && (p.status !== 'captured' || !p.captured)) return
    if (order.status !== 'pending') {
      if (p && order.payment !== p.id)
        await t.purchase.update({
          where: { id },
          data: { status: 'review', payment: order.payment || p.id },
        })
      return
    }
    const status = p ? 'paid' : 'demo'
    await t.purchase.update({ where: { id }, data: { status, payment: p?.id } })
    for (const part of order.parcels) {
      await t.parcel.update({
        where: { id: part.id },
        data: {
          status: 'placed',
          events: { create: { status: 'placed' } },
          ledgers: { create: { kind: 'sale', gross: part.amount, deduction: part.fee } },
        },
      })
      await mail(
        t,
        part.store.owner.email,
        'new:' + part.id,
        'New order',
        'Prepare order ' + part.id,
        '/seller/orders/' + part.id,
      )
      for (const l of part.lines) {
        const v = await t.variant.findUniqueOrThrow({ where: { id: l.variantId } })
        if (v.stock <= v.low)
          await mail(
            t,
            part.store.owner.email,
            'low:' + part.id + v.id,
            'Low stock',
            v.sku + ' has ' + v.stock + ' remaining.',
            '/seller/inventory',
          )
        if (!order.userId) continue
        const x = await t.pick.findFirst({
          where: { userId: order.userId, variantId: v.id, kind: 'cart' },
        })
        if (x && x.qty <= l.qty) await t.pick.delete({ where: { id: x.id } })
        else if (x)
          await t.pick.update({ where: { id: x.id }, data: { qty: { decrement: l.qty } } })
      }
    }
    const recipient = order.user?.email ?? order.guestEmail
    ensure(recipient)
    await mail(
      t,
      recipient,
      'order:' + id,
      p ? 'Order placed' : 'Test order placed · No charge',
      'Receipt ' + id + ' · ' + money(order.total),
      '/orders/' + id,
    )
    if (p)
      await mail(
        t,
        recipient,
        'paid:' + id,
        'Test payment confirmed',
        money(order.total) + ' via Razorpay test mode',
        '/orders/' + id,
      )
  })
}
export async function reconcile(id: string, paymentId?: string, event?: string) {
  const order = await db.purchase.findUniqueOrThrow({ where: { id } })
  ensure(order.provider && /^order_\w+$/.test(order.provider))
  const payments = paymentId
    ? [
        payment.parse(
          await provider(
            'payments/' +
              z
                .string()
                .regex(/^pay_\w+$/)
                .parse(paymentId),
          ),
        ),
      ]
    : z
        .object({ items: z.array(payment) })
        .parse(await provider('orders/' + order.provider + '/payments')).items
  for (const p of payments) {
    ensure(!paymentId || paymentId === p.id)
    await settle(id, (event || 'poll') + ':' + p.id + ':' + p.status, p)
  }
  return payments
}
export async function webhook(raw: Buffer, sig: string, event: string) {
  ensure(signature(raw, sig, process.env.RAZORPAY_WEBHOOK_SECRET), 'Invalid signature')
  const payload = JSON.parse(raw.toString())
  const p = payload.payload?.payment?.entity
  if (!p?.order_id) return
  const order = await db.purchase.findUnique({ where: { provider: z.string().parse(p.order_id) } })
  if (order) await reconcile(order.id, z.string().parse(p.id), 'webhook:' + event)
}
export async function prepare(id: string) {
  const order = await db.purchase.findUniqueOrThrow({ where: { id } })
  if (order.provider || order.status !== 'pending' || paymentMode() !== 'test') return
  let response
  try {
    response = await provider('orders', { amount: order.total, currency: 'INR', receipt: id })
  } catch (error) {
    // Only release on a definitive refusal. A timeout can leave an order at the provider.
    if (error instanceof OrderAccessDenied) await expire(id, 'access-denied')
    throw error
  }
  const data = z
    .object({
      id: z.string().regex(/^order_\w+$/),
      amount: z.literal(order.total),
      currency: z.literal('INR'),
    })
    .parse(response)
  await db.purchase.updateMany({
    where: { id, provider: null, status: 'pending' },
    data: { provider: data.id },
  })
}
export async function paymentCommand(op: string, d: Input, u: Actor | null) {
  if (u) allow(u, 'buyer')
  const owner: Owner | null = u ? { userId: u.id } : await guestOwner(op === 'checkout')
  ensure(owner)
  if (op === 'cancel-payment' || op === 'expire-payment') {
    const id = z.string().min(1).parse(d.id)
    const status = await closePending(id, op === 'cancel-payment' ? 'cancel' : 'timeout', owner)
    ensure(status !== 'pending', 'This payment is still pending. Refresh your cart.')
    if (status === 'paid' || status === 'demo' || status === 'review')
      return { go: '/orders/' + id }
    return { message: status === 'cancelled' ? 'Payment cancelled' : 'Reservation expired' }
  }
  const mode = paymentMode()
  ensure(mode !== 'disabled', 'Payments are not configured.')
  if (op === 'checkout') {
    const stale = await db.purchase.findFirst({
      where: { ...owner, status: 'pending', expires: { lte: new Date() } },
      select: { id: true },
    })
    if (stale) {
      const status = await closePending(stale.id, 'timeout', owner)
      if (!['cancelled', 'expired'].includes(status)) return { go: '/orders/' + stale.id }
    }
    const order = await reserve(
      'userId' in owner ? owner.userId : { ...owner, lines: await guestLines(true) },
      d,
    )
    if (!u && order.status === 'pending') await rememberReservation(order.id)
    try {
      await prepare(order.id)
    } catch {
      return { go: '/checkout/failure?id=' + order.id }
    }
    return { go: '/checkout/pay?id=' + order.id }
  }
  const id = z.string().min(1).parse(d.id)
  const order = await db.purchase.findFirst({ where: { id, ...owner } })
  ensure(order)
  if (order.status === 'pending') {
    if (op === 'pay-demo') {
      ensure(mode === 'demo' && order.expires > new Date(), 'Reservation expired')
      await settle(id, 'demo:' + id)
    } else if (op === 'retry') {
      ensure(order.expires > new Date(), 'Reservation expired')
      try {
        await prepare(id)
      } catch (error) {
        if (error instanceof OrderAccessDenied) return { go: '/checkout/failure?id=' + id }
        throw error
      }
      return { go: '/checkout/pay?id=' + id }
    } else {
      if (op === 'confirm')
        ensure(
          signature(
            order.provider + '|' + d.razorpay_payment_id,
            d.razorpay_signature,
            process.env.RAZORPAY_KEY_SECRET,
          ),
          'Invalid signature',
        )
      await reconcile(id, op === 'confirm' ? d.razorpay_payment_id : undefined)
    }
  }
  const paid = await db.purchase.findUniqueOrThrow({ where: { id } })
  return {
    go:
      '/checkout/' + (['paid', 'demo'].includes(paid.status) ? 'success' : 'failure') + '?id=' + id,
  }
}
export async function sweep() {
  for (const o of await db.purchase.findMany({
    where: { status: 'pending' },
    take: 100,
    orderBy: { expires: 'asc' },
  })) {
    try {
      if (o.expires <= new Date()) await expire(o.id)
      else if (o.provider) await reconcile(o.id)
    } catch (e) {
      console.warn('Reconcile before release', o.id, e instanceof Problem ? 'provider' : 'pending')
    }
  }
}
