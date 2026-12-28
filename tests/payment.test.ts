import { test, expect, vi } from 'vitest'
import { randomUUID, createHmac } from 'crypto'
import { db } from '@/lib/db'
import { quote } from '@/features/shopping'
import {
  reserve,
  expire,
  prepare,
  settle,
  webhook,
  signature,
  paymentMode,
} from '@/features/payments'
async function customer(ids: string[]) {
  const user = await db.user.create({
    data: {
      name: 'Test',
      email: randomUUID() + '@example.test',
      verified: true,
      role: 'buyer',
      picks: { create: ids.map((variantId) => ({ variantId, kind: 'cart' })) },
      addresses: {
        create: {
          name: 'M',
          pin: '100001',
          street: 'Lane',
          state: 'KA',
          city: 'City',
          phone: '9999999999',
        },
      },
    },
    include: { addresses: true },
  })
  return {
    id: user.id,
    d: {
      attempt: randomUUID(),
      address: user.addresses[0].id,
      expected: String((await quote(db, user.id)).total),
    },
  }
}
test('guest checkout rechecks prices and sends the reserved total to Razorpay only once on retry', async () => {
  const cart = { guestHash: randomUUID(), lines: [{ id: 'v1-0', qty: 2 }] }
  const total = (await quote(db, cart.lines)).total
  const data = {
    attempt: randomUUID(),
    email: 'guest@example.test',
    name: 'Guest Tester',
    street: 'Test Lane',
    city: 'Delhi',
    state: 'Delhi',
    phone: '9999999999',
    pin: '110001',
    expected: String(total),
  }
  await expect(reserve(cart, { ...data, expected: '1' })).rejects.toThrow('total changed')
  const order = await reserve(cart, data)
  expect((await reserve(cart, data)).id).toBe(order.id)
  await expect(reserve({ ...cart, guestHash: randomUUID() }, data)).rejects.toThrow('Access denied')
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_fixture')
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'fixture')
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'fixture')
  const fetchOrder = vi.fn(async (url: string, init: RequestInit) => {
    expect(url).toBe('https://api.razorpay.com/v1/orders')
    expect(JSON.parse(String(init.body))).toEqual({
      amount: total,
      currency: 'INR',
      receipt: order.id,
    })
    return Response.json({ id: 'order_' + order.id, amount: total, currency: 'INR' })
  })
  vi.stubGlobal('fetch', fetchOrder)
  try {
    await prepare(order.id)
    await prepare(order.id)
    expect(fetchOrder).toHaveBeenCalledTimes(1)
  } finally {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    await db.purchase.update({ where: { id: order.id }, data: { expires: new Date(0) } })
    await expire(order.id)
  }
})
test('order access refusal releases reserved stock once and preserves the cart', async () => {
  const { id, d } = await customer(['v1-0'])
  const stock = async () => (await db.variant.findUniqueOrThrow({ where: { id: 'v1-0' } })).stock
  const initial = await stock()
  const order = await reserve(id, d)
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_fixture')
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'fixture')
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'fixture')
  try {
    vi.stubGlobal('fetch', async () => {
      throw Error('Timeout')
    })
    await expect(prepare(order.id)).rejects.toThrow('Timeout')
    expect(await stock()).toBe(initial - 1)
    vi.stubGlobal('fetch', async () =>
      Response.json({ error: { description: 'Access Denied' } }, { status: 400 }),
    )
    await expect(prepare(order.id)).rejects.toThrow('Your cart is saved')
    await expire(order.id, 'access-denied')
    expect(await stock()).toBe(initial)
    expect(await db.pick.count({ where: { userId: id, kind: 'cart' } })).toBe(1)
    expect((await db.purchase.findUniqueOrThrow({ where: { id: order.id } })).status).toBe(
      'expired',
    )
  } finally {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})
test('race on last unit and release exactly once', async () => {
  const v = await db.variant.create({
    data: {
      productId: 'p0',
      sku: randomUUID(),
      size: 'test',
      color: 'test',
      price: 349900,
      mrp: 449900,
      stock: 1,
    },
  })
  try {
    const buyers = await Promise.all([customer([v.id]), customer([v.id])])
    const r = await Promise.allSettled(buyers.map((b) => reserve(b.id, b.d)))
    expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(1)
    const o = await db.purchase.findFirstOrThrow({
      where: { userId: { in: buyers.map((b) => b.id) } },
    })
    await db.purchase.update({ where: { id: o.id }, data: { expires: new Date(0) } })
    await Promise.all([expire(o.id), expire(o.id)])
    expect((await db.variant.findUniqueOrThrow({ where: { id: v.id } })).stock).toBe(1)
  } finally {
    await db.variant.update({ where: { id: v.id }, data: { active: false } })
  }
})
test('signed webhooks re-fetch provider, split totals and deduplicate', async () => {
  expect(paymentMode()).toBe('demo')
  const { id, d } = await customer(['v0-0', 'v1-0'])
  await expect(reserve(id, { ...d, expected: '1' })).rejects.toThrow()
  const o = await reserve(id, d)
  expect((await reserve(id, d)).id).toBe(o.id)
  const provider = 'order_' + o.id,
    pay = 'pay_' + o.id
  await db.purchase.update({ where: { id: o.id }, data: { provider } })
  const raw = Buffer.from(
    JSON.stringify({ payload: { payment: { entity: { id: pay, order_id: provider } } } }),
  )
  vi.stubEnv('RAZORPAY_KEY_ID', 'rzp_test_fixture')
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'fixture')
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'fixture')
  const sig = createHmac('sha256', 'fixture').update(raw).digest('hex')
  const p = {
    id: pay,
    order_id: provider,
    status: 'captured',
    amount: o.total,
    currency: 'INR' as const,
    captured: true,
  }
  vi.stubGlobal('fetch', async () => Response.json(p))
  try {
    expect(signature(raw, 'invalid', 'fixture')).toBe(false)
    await expect(webhook(raw, 'bad', 'one')).rejects.toThrow()
    await settle(o.id, 'auth', { ...p, status: 'authorized', captured: false })
    expect((await db.purchase.findUniqueOrThrow({ where: { id: o.id } })).status).toBe('pending')
    await webhook(raw, sig, 'one')
    await webhook(raw, sig, 'one')
    await settle(o.id, 'late', { ...p, status: 'failed', captured: false })
    const paid = await db.purchase.findUniqueOrThrow({
      where: { id: o.id },
      include: { parcels: true },
    })
    expect(paid.status).toBe('paid')
    expect(paid.parcels).toHaveLength(2)
    expect(paid.parcels.reduce((s, v) => s + v.amount, 0)).toBe(o.total)
    expect(await db.ledger.count({ where: { parcel: { purchaseId: o.id } } })).toBe(2)
  } finally {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  }
})
