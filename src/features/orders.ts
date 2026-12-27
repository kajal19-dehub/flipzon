import { db, ensure, money, Tx } from '@/lib/db'
import { Actor, allow, audit, Input } from './auth'
import { guestOwner, type Owner } from './guest'
import { serial } from './payments'
import { adjust } from './catalog'
import { mail } from './mail'
import { z } from 'zod'
export const orderDetails = {
  parcels: {
    include: {
      lines: { include: { variant: { select: { product: { select: { slug: true } } } } } },
      events: { orderBy: { createdAt: 'asc' } },
      refund: true,
      store: { select: { name: true } },
    },
  },
} as const
export async function ownOrder(userId: string | Owner, id: string) {
  ensure(id)
  return db.purchase.findFirst({
    where: { id, ...(typeof userId === 'string' ? { userId } : userId) },
    include: orderDetails,
  })
}
export async function receipt(userId: string | Owner, id: string) {
  const order = await ownOrder(userId, id)
  if (!order || !['demo', 'paid'].includes(order.status)) return null
  return [
    'FLIPZON · ' + (order.status === 'demo' ? 'SIMULATED ORDER' : 'RAZORPAY TEST PAYMENT'),
    'Receipt ' + id,
    'Not a tax invoice',
    order.createdAt.toISOString(),
    order.destination,
    ...order.parcels.flatMap((p) => [
      p.store.name,
      ...p.lines.map(
        (l) => l.sku + ' · ' + l.title + ' × ' + l.qty + ' · ' + money(l.price * l.qty),
      ),
      'Seller portion incl. adjustments ' + money(p.amount) + ' · ' + p.status,
    ]),
    'Discount −' + money(order.discount),
    'Shipping ' + money(order.shipping),
    'Tax ' + money(order.tax),
    'Order total ' + money(order.total),
  ].join('\n')
}
export function canCancel(status: string) {
  return ['placed', 'packed'].includes(status)
}
export function returnDeadline(delivered: Date, days: number) {
  return new Date(delivered.getTime() + days * 86400000)
}
export function returnWindow(days = 0) {
  return days > 0
    ? 'Request a return within ' + days + (days === 1 ? ' day' : ' days') + ' of delivery.'
    : 'Returns are currently unavailable.'
}
export function canReturn(status: string, delivered: Date | null, days: number) {
  return (
    status === 'delivered' &&
    delivered !== null &&
    days > 0 &&
    returnDeadline(delivered, days).getTime() > Date.now()
  )
}
export async function restore(t: Tx, id: string, reason: string) {
  const lines = await t.line.findMany({ where: { parcelId: id } })
  for (const l of lines) await adjust(t, l.variantId, l.qty, reason + ' ' + id)
}
export async function updateStatus(
  t: Tx,
  id: string,
  status: string,
  actor: string,
  tracking?: string,
) {
  const part = await t.parcel.update({
    where: { id },
    data: {
      status,
      tracking,
      delivered: status === 'delivered' ? new Date() : undefined,
      events: { create: { status } },
    },
    include: { purchase: { include: { user: true } }, store: { include: { owner: true } } },
  })
  await audit(t, actor, status, id)
  const recipient = part.purchase.user?.email ?? part.purchase.guestEmail
  ensure(recipient)
  await mail(
    t,
    recipient,
    id + ':' + status,
    'Order ' + status,
    'Your shipment ' + id + ' is now ' + status + '. ' + (tracking || ''),
    '/orders/' + part.purchaseId,
  )
  if (['cancelled', 'return requested', 'refunded'].includes(status))
    await mail(
      t,
      part.store.owner.email,
      'seller:' + id + ':' + status,
      'Order ' + status,
      'Review shipment ' + id,
      '/seller/orders/' + id,
    )
}
export async function requestRefund(d: Input, u: Actor | null) {
  if (u) allow(u, 'buyer')
  const owner = u ? { userId: u.id } : await guestOwner()
  ensure(owner)
  const { id, reason } = z
    .object({ id: z.string().min(1), reason: z.string().trim().min(3).max(300) })
    .parse(d)
  return serial(async (t) => {
    const p = await t.parcel.findFirst({
      where: { id, purchase: { ...owner, status: { in: ['demo', 'paid'] } } },
    })
    ensure(p)
    const cancel = canCancel(p.status)
    ensure(
      cancel ||
        canReturn(
          p.status,
          p.delivered,
          (await t.policy.findUnique({ where: { id: 'main' } }))?.days ?? 0,
        ),
      'Not eligible for cancellation or return',
    )
    await t.refund.create({ data: { parcelId: id, reason } })
    if (cancel) await restore(t, id, 'Cancellation')
    await updateStatus(
      t,
      id,
      cancel ? 'cancelled' : 'return requested',
      u?.id ?? 'guest:' + p.purchaseId,
    )
    return { message: 'Request recorded. Refund pending review.' }
  })
}
