import { test, expect } from 'vitest'
import { db, env } from '@/lib/db'
import { administer } from '@/features/admin'
import { randomUUID } from 'crypto'
test('server admin only, auditable change and one refund', async () => {
  const actor = (id: string) =>
    db.user.findUniqueOrThrow({ where: { id }, include: { store: true } })
  const admin = await actor('admin')
  const d = { action: 'disable', id: randomUUID() }
  for (const user of [null, await actor('buyer'), await actor('seller')])
    await expect(administer(d, user)).rejects.toThrow('Access denied')
  expect(env.APP_URL).toContain('localhost')
  const user = await db.user.create({
    data: { id: d.id, email: d.id + '@example.test', name: 'Test', role: 'buyer' },
  })
  await administer(d, admin)
  expect((await db.audit.findFirstOrThrow({ where: { resource: user.id } })).actor).toBe('admin')
  const o = await db.purchase.create({
    data: {
      attempt: randomUUID(),
      userId: user.id,
      destination: 'Test',
      total: 100,
      status: 'demo',
      expires: new Date(),
      parcels: {
        create: {
          storeId: 'studio',
          amount: 100,
          fee: 5,
          status: 'cancelled',
          refund: { create: { reason: 'test' } },
          ledgers: { create: { kind: 'sale', gross: 100, deduction: 5 } },
        },
      },
    },
    include: { parcels: { include: { refund: true } } },
  })
  const refund = { action: 'refund', id: o.parcels[0].refund!.id }
  await administer(refund, admin)
  await expect(administer(refund, admin)).rejects.toThrow()
  expect(
    (await db.ledger.aggregate({ _sum: { gross: true }, where: { parcelId: o.parcels[0].id } }))
      ._sum.gross,
  ).toBe(0)
})
