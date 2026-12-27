import { test, expect } from 'vitest'
import { db } from '@/lib/db'
import { metrics, sellerAction } from '@/features/seller'
import { randomUUID } from 'crypto'
test('seller metrics, state transitions and store boundaries', async () => {
  const actor = (id: string) =>
    db.user.findUniqueOrThrow({ where: { id }, include: { store: true } })
  const u = await actor('studio'),
    other = await actor('seller')
  const m = await metrics(u, {})
  const o = await db.purchase.create({
    data: {
      attempt: randomUUID(),
      userId: 'buyer',
      destination: 'Test',
      total: 100,
      status: 'demo',
      expires: new Date(),
      parcels: {
        create: {
          storeId: 'studio',
          amount: 100,
          fee: 5,
          status: 'placed',
          ledgers: { create: { kind: 'sale', gross: 100, deduction: 5 } },
        },
      },
    },
    include: { parcels: true },
  })
  const id = o.parcels[0].id
  expect((await metrics(u, {})).net).toBe(m.net + 95)
  await expect(sellerAction('stock', { id: 'v0-0', change: '1' }, u)).rejects.toThrow()
  await expect(sellerAction('fulfill', { id, next: 'packed' }, other)).rejects.toThrow()
  await expect(sellerAction('fulfill', { id, next: 'delivered' }, u)).rejects.toThrow()
  for (const next of ['packed', 'shipped', 'delivered'])
    await sellerAction('fulfill', { id, next, tracking: 'ABC' }, u)
  expect((await db.parcel.findUniqueOrThrow({ where: { id } })).status).toBe('delivered')
})
