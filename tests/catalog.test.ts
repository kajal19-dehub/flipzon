import { test, expect } from 'vitest'
import { db } from '@/lib/db'
import { filters, listing } from '@/features/catalog'
test('seed, filters and ownership', async () => {
  expect(await db.product.count({ where: filters({}) })).toBeGreaterThanOrEqual(50)
  expect(
    await db.product.count({ where: filters({ q: 'headphones', max: '3500', deals: '1' }) }),
  ).toBeGreaterThan(0)
  const u = await db.user.findUniqueOrThrow({ where: { id: 'seller' }, include: { store: true } })
  await expect(listing({ archive: 'p1' }, u)).rejects.toThrow()
  expect((await db.product.findUniqueOrThrow({ where: { id: 'p1' } })).status).toBe('published')
})
