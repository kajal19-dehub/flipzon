import { cookies } from 'next/headers'
import { db, ensure, env } from '@/lib/db'
import { publicWhere } from './catalog'
import { cartPreview, previewDetails, quantity } from './shopping'
import { digest, type Input } from './auth'
import { randomBytes } from 'crypto'
import { z } from 'zod'
const schema = z.array(z.object({ id: z.string().min(1).max(45), qty: quantity })).max(20)
const name = 'flipzon-bag'
const session = 'flipzon-guest'
const reservation = 'flipzon-reservation'
const options = {
  httpOnly: true,
  sameSite: 'lax',
  secure: env.APP_URL.startsWith('https'),
  path: '/',
} as const
export type Owner = { userId: string } | { guestHash: string }
export async function guestOwner(create = false) {
  const jar = await cookies()
  let token = jar.get(session)?.value
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    if (!create) return null
    token = randomBytes(32).toString('hex')
    jar.set(session, token, { ...options, maxAge: 60 * 86400 })
  }
  return { guestHash: digest(token) }
}
export async function rememberReservation(id: string) {
  const jar = await cookies()
  jar.set(reservation, id, { ...options, maxAge: 604800 })
}
// A webhook may settle a payment while the browser is away.
export async function guestLines(mutating = false) {
  const jar = await cookies()
  const text = jar.get(name)?.value
  if (!text) return []
  let rows: z.infer<typeof schema>
  try {
    rows = schema.parse(JSON.parse(text))
  } catch {
    return []
  }
  const id = jar.get(reservation)?.value
  if (!id) return rows
  const owner = await guestOwner()
  const order =
    owner &&
    (await db.purchase.findFirst({
      where: { id, ...owner, status: { in: ['demo', 'paid'] } },
      select: { parcels: { select: { lines: { select: { variantId: true, qty: true } } } } },
    }))
  if (!order) return rows
  const purchased = new Map(
    order.parcels.flatMap((p) => p.lines.map((l) => [l.variantId, l.qty] as const)),
  )
  const remaining = rows
    .map((r) => ({ ...r, qty: r.qty - (purchased.get(r.id) || 0) }))
    .filter((r) => r.qty > 0)
  if (mutating) {
    jar.delete(reservation)
    jar.set(name, JSON.stringify(remaining), { ...options, maxAge: 604800 })
  }
  return remaining
}
export async function guest(op: string, d: Input) {
  ensure(d.kind === 'cart' && ['pick', 'remove', 'quantity'].includes(op))
  const rows = await guestLines(true),
    jar = await cookies()
  const id = z.string().min(1).max(45).parse(d.variantId)
  const next = rows.filter((r) => r.id !== id)
  let item
  if (op !== 'remove') {
    const v = await db.variant.findFirst({
      include: previewDetails,
      where: { id, active: true, product: publicWhere },
    })
    const qty = quantity.parse(
      op === 'quantity' ? d.qty : (rows.find((r) => r.id === id)?.qty || 0) + 1,
    )
    ensure(v && qty <= v.stock, 'Insufficient stock.')
    ensure(next.length < 20, 'Sign in for a larger cart.')
    if (op === 'pick') item = cartPreview(v, qty)
    next.push({ id, qty })
  }
  if (next.length) {
    await guestOwner(true)
    jar.set(name, JSON.stringify(next), { ...options, maxAge: 604800 })
  } else jar.delete(name)
  return { message: 'Guest cart updated', item }
}
const savedName = 'flipzon-wishlist'
export async function guestWishlist(): Promise<string[]> {
  const value = (await cookies()).get(savedName)?.value
  if (!value) return []
  const items = value.split('.')
  return items.length <= 75 && items.every((s) => /^[a-zA-Z0-9_-]{1,45}$/.test(s))
    ? [...new Set(items)]
    : []
}
export async function saveGuest(op: string, d: Input) {
  ensure(op === 'pick' || op === 'remove')
  const id = z
    .string()
    .regex(/^[a-zA-Z0-9_-]{1,45}$/)
    .parse(d.variantId)
  const ids = (await guestWishlist()).filter((x) => x !== id)
  if (op === 'pick') {
    ensure(
      await db.variant.findFirst({ where: { id, active: true, product: publicWhere } }),
      'Product unavailable',
    )
    ensure(ids.length < 75, 'Sign in for a larger wishlist.')
    ids.unshift(id)
  }
  const jar = await cookies()
  if (ids.length) jar.set(savedName, ids.join('.'), { ...options, maxAge: 60 * 86400 })
  else jar.delete(savedName)
  return { message: op === 'pick' ? 'Saved to wishlist' : 'Removed from wishlist' }
}
export async function mergeGuest(userId: string) {
  const jar = await cookies()
  const rows = await guestLines()
  const saved = await guestWishlist()
  await db.$transaction(
    async (t) => {
      if (saved.length) {
        const variants = await t.variant.findMany({
          where: { id: { in: saved }, active: true, product: publicWhere },
          select: { id: true },
        })
        await t.pick.createMany({
          data: variants.map((v) => ({ userId, kind: 'wishlist', variantId: v.id, qty: 1 })),
          skipDuplicates: true,
        })
      }
      for (const { id, qty } of rows) {
        const key = { userId, kind: 'cart', variantId: id }
        const v = await t.variant.findFirst({ where: { id, active: true, product: publicWhere } })
        if (!v?.stock) continue
        const where = { userId_variantId_kind: key }
        const old = await t.pick.findUnique({ where })
        const count = Math.min(v.stock, Math.max(old?.qty || 0, qty))
        await t.pick.upsert({ where, create: { ...key, qty: count }, update: { qty: count } })
      }
    },
    { isolationLevel: 'Serializable' },
  )
  jar.delete(name)
  jar.delete(savedName)
  jar.delete(reservation)
  return { message: 'Available items merged into your cart.' }
}
export async function hasGuest() {
  const jar = await cookies()
  return jar.has(name) || jar.has(savedName)
}
