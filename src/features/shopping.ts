import { db, ensure, Tx } from '@/lib/db'
import { Actor, allow, Input } from './auth'
import { pictures, publicWhere } from './catalog'
import { z } from 'zod'
export const previewDetails = { product: { select: { title: true, photos: pictures } } }
export function cartPreview(
  v: {
    price: number
    color: string
    size: string
    product: { title: string; photos: { url: string; color: string | null }[] }
  },
  qty: number,
) {
  const { title, photos } = v.product
  const photo = photos.find((p) => p.color === v.color) ?? photos[0]
  return { title, image: photo?.url, color: v.color, size: v.size, price: v.price, qty }
}
export const quantity = z.coerce.number().int().min(1).max(20)
export const delivery = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, 'Enter a 10-digit mobile number'),
  street: z.string().trim().min(5).max(180),
  city: z.string().trim().min(2).max(60),
  state: z.string().trim().min(2).max(60),
  pin: z
    .string()
    .trim()
    .regex(/^[1-9]\d{5}$/, 'Enter a 6-digit PIN code'),
})
export const pickOps = [
  'pick',
  'remove',
  'quantity',
  'address',
  'delete-address',
  'review',
  'recent',
]
export async function shopping(op: string, d: Input, u: Actor | null) {
  allow(u, 'buyer')
  const userId = u.id
  if (op === 'address') {
    const data = delivery.parse(d)
    await db.address.create({ data: { ...data, userId } })
    return { message: 'Address saved' }
  }
  if (op === 'delete-address') {
    ensure(d.id)
    ensure((await db.address.deleteMany({ where: { userId, id: d.id } })).count)
    return { message: 'Address deleted' }
  }
  if (op === 'review') {
    const data = z
      .object({
        productId: z.string().min(1),
        stars: z.coerce.number().int().min(1).max(5),
        body: z.string().trim().min(5).max(800),
      })
      .parse(d)
    await db.$transaction(
      async (t) => {
        ensure(
          await t.line.findFirst({
            where: {
              variant: { productId: data.productId },
              parcel: {
                status: 'delivered',
                purchase: { userId, status: { in: ['paid', 'demo'] } },
              },
            },
          }),
          'Only delivered purchases can be reviewed.',
        )
        await t.review.create({ data: { userId, ...data } })
        await rating(t, data.productId)
      },
      { isolationLevel: 'Serializable' },
    )
    return { message: 'Review submitted' }
  }
  const variantId = z.string().min(1).parse(d.variantId),
    kind = op === 'recent' ? 'recent' : z.enum(['cart', 'wishlist', 'compare']).parse(d.kind)
  const key = { userId, variantId, kind },
    where = { userId_variantId_kind: key }
  if (op === 'remove') {
    await db.pick.deleteMany({ where: key })
    return { message: 'Removed' }
  }
  return db.$transaction(
    async (t) => {
      const v = await t.variant.findFirst({
        where: { id: variantId, active: true, product: publicWhere },
        include: previewDetails,
      })
      ensure(v, 'Product unavailable')
      const old = await t.pick.findUnique({ where })
      if (kind === 'wishlist' && old) {
        await t.pick.delete({ where })
        return { message: 'Removed from wishlist' }
      }
      if (kind === 'compare' && !old)
        ensure((await t.pick.count({ where: { userId, kind } })) < 4, 'Compare up to four products')
      const qty =
        kind === 'cart'
          ? quantity.parse(quantity.parse(d.qty || 1) + (op === 'quantity' ? 0 : old?.qty || 0))
          : 1
      ensure(kind !== 'cart' || qty <= v.stock, 'Insufficient stock')
      await t.pick.upsert({
        where,
        create: { ...key, qty },
        update: { qty, updatedAt: new Date() },
      })
      return {
        message: kind === 'cart' ? 'Cart updated' : 'Saved',
        item: kind === 'cart' && op === 'pick' ? cartPreview(v, qty) : undefined,
      }
    },
    { isolationLevel: 'Serializable' },
  )
}
export async function rating(t: Tx, productId: string) {
  const a = await t.review.aggregate({ where: { productId, visible: true }, _avg: { stars: true } })
  await t.product.update({
    where: { id: productId },
    data: { rating: Math.round((a._avg.stars || 0) * 10) },
  })
}
export const rate = (value: number, bps: number) => Math.floor((value * bps + 5000) / 10000)
export type CartSource = string | { id: string; qty: number }[]
export async function cartRows(t: Tx, source: CartSource) {
  const include = { product: { include: { photos: pictures } } }
  if (typeof source === 'string')
    return t.pick.findMany({
      where: { kind: 'cart', userId: source },
      include: { variant: { include } },
      orderBy: { variantId: 'asc' },
    })
  const quantities = new Map(source.map((r) => [r.id, r.qty]))
  const variants = await t.variant.findMany({
    where: { id: { in: [...quantities.keys()] }, active: true, product: publicWhere },
    include,
    orderBy: { id: 'asc' },
  })
  return variants.map((variant) => ({
    variantId: variant.id,
    variant,
    qty: quantities.get(variant.id)!,
  }))
}
export async function quote(t: Tx, source: CartSource, code = '') {
  const rows = await cartRows(t, source)
  if (typeof source !== 'string')
    ensure(
      rows.length === source.length,
      'Some products are no longer available. Review your cart.',
    )
  return priceCart(t, rows, code)
}
export async function priceCart(t: Tx, rows: Awaited<ReturnType<typeof cartRows>>, code: string) {
  ensure(rows.length && rows.length <= 60, 'Choose between 1 and 60 cart items.')
  const valid = await t.variant.count({
    where: { id: { in: rows.map((r) => r.variantId) }, active: true, product: publicWhere },
  })
  ensure(valid === rows.length, 'Some products are no longer available.')
  const policy = await t.policy.findUnique({ where: { id: 'main' } })
  ensure(policy, 'Checkout policies have not been configured')
  const coupon = code
    ? await t.coupon.findFirst({
        where: { code: code.toUpperCase(), active: true, expires: { gt: new Date() } },
      })
    : null
  ensure(!code || coupon, 'Coupon is unknown or expired.')
  const groups = Array.from(new Set(rows.map((r) => r.variant.product.storeId)))
    .sort()
    .map((storeId, i) => {
      const lines = rows
        .filter((r) => r.variant.product.storeId === storeId)
        .map(({ qty, variant: v }) => {
          ensure(quantity.parse(qty) <= v.stock, 'Stock changed. Update quantities.')
          return {
            variantId: v.id,
            qty,
            sku: v.sku,
            title: v.product.title + ' · ' + v.color + ' / ' + v.size,
            price: v.price,
          }
        })
      const gross = lines.reduce((sum, l) => sum + l.price * l.qty, 0)
      ensure(gross <= 1000000000, 'Order exceeds limit.')
      const eligible = !!coupon && (!coupon.storeId || coupon.storeId === storeId)
      return { storeId, lines, gross, eligible, shipping: i === 0 ? policy.shipping : 0 }
    })
  const eligible = groups.reduce((s, g) => s + (g.eligible ? g.gross : 0), 0)
  ensure(
    !coupon || (eligible > 0 && eligible >= coupon.minimum),
    'Coupon minimum or seller requirement not met.',
  )
  const parcels = groups.map((g) => {
    const discount = coupon && g.eligible ? rate(g.gross, coupon.percent * 100) : 0
    const base = g.gross - discount,
      tax = rate(base, policy.tax),
      fee = rate(base, policy.fee)
    return { ...g, discount, tax, fee, amount: base + tax + g.shipping }
  })
  const sum = (key: 'amount' | 'tax' | 'discount' | 'gross') =>
    parcels.reduce((s, g) => s + g[key], 0)
  const total = sum('amount')
  ensure(total > 0 && total <= 1000000000, 'Order exceeds limit.')
  return {
    total,
    tax: sum('tax'),
    discount: sum('discount'),
    shipping: policy.shipping,
    coupon: coupon?.code,
    parcels,
    subtotal: sum('gross'),
  }
}
