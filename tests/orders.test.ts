import { test, expect } from 'vitest'
import { db } from '@/lib/db'
import { requestRefund, receipt, ownOrder, canReturn } from '@/features/orders'
import { randomUUID } from 'crypto'
test('private receipt, eligibility, scoped cancellation and no replay', async () => {
  const u = await db.user.findUniqueOrThrow({ where: { id: 'buyer' }, include: { store: true } })
  const other = { ...u, id: 'not-owner' }
  const o = await db.purchase.create({
    data: {
      attempt: randomUUID(),
      userId: u.id,
      destination: 'Test',
      total: 100,
      status: 'demo',
      expires: new Date(),
      parcels: { create: { storeId: 'studio', amount: 100, fee: 5, status: 'placed' } },
    },
    include: { parcels: true },
  })
  const d = { id: o.parcels[0].id, reason: 'Not required' }
  expect(await ownOrder(other.id, o.id)).toBeNull()
  expect(await receipt(other.id, o.id)).toBeNull()
  expect(await receipt(u.id, o.id)).toContain('₹1')
  await expect(requestRefund(d, other)).rejects.toThrow()
  await requestRefund(d, u)
  await expect(requestRefund(d, u)).rejects.toThrow()
  expect((await ownOrder(u.id, o.id))?.parcels[0].status).toBe('cancelled')
  expect(canReturn('delivered', new Date(0), 7)).toBe(false)
  expect(canReturn('delivered', new Date(), 7)).toBe(true)
  expect(canReturn('delivered', new Date(), 0)).toBe(false)
  expect(canReturn('delivered', null, 7)).toBe(false)
  expect(canReturn('shipped', new Date(), 7)).toBe(false)
})

test('expired shipments cannot be returned even by a signed-in owner', async () => {
  const u = await db.user.findUniqueOrThrow({ where: { id: 'buyer' }, include: { store: true } })
  const expired = await db.parcel.create({
    data: {
      purchase: {
        create: {
          attempt: randomUUID(),
          userId: u.id,
          destination: 'Test',
          total: 100,
          status: 'demo',
          expires: new Date(),
        },
      },
      store: { connect: { id: 'seller' } },
      status: 'delivered',
      delivered: new Date(0),
      amount: 100,
      fee: 5,
    },
  })
  await expect(requestRefund({ id: expired.id, reason: 'Late request' }, u)).rejects.toThrow(
    'Not eligible',
  )
  expect(await db.refund.count({ where: { parcelId: expired.id } })).toBe(0)
})
