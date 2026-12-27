import { test, expect } from 'vitest'
import { db, demo } from '@/lib/db'
import { authCommand } from '@/features/auth'
import { signature } from '@/features/payments'
import { paise, listing } from '@/features/catalog'
import { quantity, rate } from '@/features/shopping'
import { randomUUID, createHmac } from 'crypto'
test('exact prices, integer rounding and limits', () => {
  expect(paise.parse('0.07')).toBe(7)
  expect(paise.parse('342.5')).toBe(34250)
  expect(() => paise.parse('10.011')).toThrow()
  expect(() => quantity.parse('1.1')).toThrow()
  expect(rate(105, 1000)).toBe(11)
  const raw = '{"event":"sample"}'
  const sig = createHmac('sha256', 'test').update(raw).digest('hex')
  expect(signature(raw, sig, 'test')).toBe(true)
  expect(signature(raw + ' ', sig, 'test')).toBe(false)
})
test('expired verification token and alternate disclosure', async () => {
  expect(demo).toBe(true)
  const u = await db.user.findUniqueOrThrow({ where: { id: 'seller' }, include: { store: true } })
  const token = randomUUID()
  const { digest } = await import('@/features/auth')
  await db.token.create({
    data: { userId: u.id, purpose: 'verify', digest: digest(token), expires: new Date(1) },
  })
  await expect(authCommand('verify-email', { token }, null)).rejects.toThrow()
  const missing = await authCommand('forgot-email', { email: randomUUID() + '@example.test' }, null)
  expect(JSON.stringify(missing)).not.toContain('@')
  const p = await db.product.findUniqueOrThrow({ where: { id: 'p0' } })
  const d = {
    ...Object.fromEntries(Object.entries(p).map(([k, v]) => [k, String(v)])),
    photos: JSON.stringify([
      { url: 'https://example.test/foreign.png', alt: 'unowned', color: '' },
    ]),
    variants: JSON.stringify([
      { sku: 'x', color: 'black', size: 'M', stock: 2, low: 1, price: '5', mrp: '6' },
    ]),
  }
  await expect(listing(d, u)).rejects.toThrow('uploaded image')
})
