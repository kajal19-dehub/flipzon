import { db } from '@/lib/db'
import { quote, shopping } from '@/features/shopping'
import { test, expect } from 'vitest'
import { randomUUID } from 'crypto'
test('cart is scoped, persistent and repriced', async () => {
  const u = await db.user.create({
    data: { name: 'Test', role: 'buyer', verified: true, email: randomUUID() + '@example.test' },
    include: { store: true },
  })
  const item = { kind: 'cart', variantId: 'v0-0', price: '1' }
  await shopping('pick', item, u)
  expect((await quote(db, u.id, 'COZY10')).discount).toBe(34990)
  await expect(quote(db, u.id, 'FAKE')).rejects.toThrow()
  await expect(shopping('quantity', { ...item, qty: '-2' }, u)).rejects.toThrow()
  await expect(
    shopping('review', { productId: 'p0', stars: '5', body: 'great' }, u),
  ).rejects.toThrow()
  await shopping('quantity', { ...item, qty: '2' }, u)
  await shopping('remove', item, { ...u, id: 'unknown' })
  expect((await quote(db, u.id)).subtotal).toBe(699800)
  await shopping('remove', item, u)
  await expect(quote(db, u.id)).rejects.toThrow()
})
