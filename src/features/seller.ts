import { db, ensure, demo, reportableOrders } from '@/lib/db'
import { Actor, allow, audit, Input, storeOf } from './auth'
import { adjust, paise } from './catalog'
import { restore, updateStatus } from './orders'
import { serial } from './payments'
import { z } from 'zod'
export const nextStep: Record<string, string> = {
  placed: 'packed',
  packed: 'shipped',
  shipped: 'delivered',
  'return requested': 'returned',
}
export async function sellerAction(op: string, d: Input, u: Actor | null) {
  allow(u)
  if (op === 'coupon') {
    const storeId = u.role === 'admin' ? null : storeOf(u).id
    const data = z
      .object({
        code: z
          .string()
          .toUpperCase()
          .regex(/^[A-Z0-9]{3,24}$/),
        percent: z.coerce.number().int().min(1).max(90),
        minimum: paise,
        expires: z.coerce.date().min(new Date()),
      })
      .parse(d)
    await db.$transaction(async (t) => {
      await t.coupon.create({ data: { ...data, storeId } })
      await audit(t, u.id, 'coupon', data.code)
    })
    return { message: 'Coupon created' }
  }
  const id = z.string().min(1).parse(d.id)
  if (op === 'stop-coupon') {
    const storeId = u.role === 'admin' ? null : storeOf(u).id
    await db.$transaction(async (t) => {
      ensure((await t.coupon.updateMany({ where: { id, storeId }, data: { active: false } })).count)
      await audit(t, u.id, 'disable coupon', id)
    })
    return { message: 'Coupon disabled' }
  }
  const storeId = storeOf(u).id
  return serial(async (t) => {
    if (op === 'stock') {
      ensure(await t.variant.findFirst({ where: { id, product: { storeId } } }))
      await adjust(
        t,
        id,
        z.coerce.number().int().min(-100000).max(100000).parse(d.change),
        'Seller ' + u.id,
      )
      return { message: 'Inventory adjusted' }
    }
    const p = await t.parcel.findFirst({
      where: { id, storeId, purchase: { status: { in: ['demo', 'paid'] } } },
    })
    ensure(p && nextStep[p.status] && nextStep[p.status] === d.next, 'Invalid fulfillment step')
    if (d.next === 'returned') await restore(t, id, 'Return')
    await updateStatus(
      t,
      id,
      d.next,
      u.id,
      d.next === 'shipped' ? z.string().trim().min(3).max(100).parse(d.tracking) : undefined,
    )
    return { message: 'Shipment updated' }
  })
}
export function range(q: Input) {
  const from = z.iso.date().safeParse(q.from)
  const days = [7, 30, 90].includes(Number(q.days)) ? Number(q.days) : 30
  return {
    gte: from.success
      ? new Date(from.data + 'T00:00:00+05:30')
      : new Date(Date.now() - days * 86400000),
  }
}
export async function metrics(u: Actor, q: Input) {
  const storeId = storeOf(u).id,
    createdAt = range(q)
  const [orders, ledger, stock, count] = await Promise.all([
    db.parcel.findMany({
      where: {
        storeId,
        createdAt,
        purchase: { status: { in: demo ? ['paid', 'demo'] : ['paid'] } },
      },
      include: { lines: true },
    }),
    db.ledger.findMany({
      where: { createdAt, parcel: { storeId, purchase: reportableOrders } },
      include: { parcel: { select: { status: true } } },
      orderBy: { createdAt: 'asc' },
    }),
    db.variant.findMany({
      where: {
        active: true,
        product: { storeId, status: 'published' },
        stock: { lte: db.variant.fields.low },
      },
      select: { sku: true, stock: true },
    }),
    db.product.count({ where: { storeId, status: 'published', blocked: false } }),
  ])
  const periods = new Map<string, number>(),
    products = new Map<string, number>(),
    statuses = new Map<string, number>()
  let gross = 0,
    fees = 0,
    refunds = 0,
    eligible = 0
  for (const row of ledger) {
    const day = row.createdAt.toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })
    const net = row.gross - row.deduction
    periods.set(day, (periods.get(day) || 0) + net)
    if (row.gross < 0) refunds -= row.gross
    else gross += row.gross
    fees += row.deduction
    if (row.parcel.status === 'delivered') eligible += net
  }
  for (const o of orders) {
    statuses.set(o.status, (statuses.get(o.status) || 0) + 1)
    for (const l of o.lines) products.set(l.title, (products.get(l.title) || 0) + l.qty)
  }
  return {
    gross,
    fees,
    refunds,
    net: gross - fees - refunds,
    eligible,
    low: stock,
    active: count,
    orders: orders.length,
    statuses: Array.from(statuses),
    top: Array.from(products)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5),
    chart: Array.from(periods, ([day, total]) => ({ day, net: total / 100 })),
  }
}
