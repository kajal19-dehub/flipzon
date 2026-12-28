import { db, ensure, demo, Tx } from '@/lib/db'
import { Actor, Input, storeOf } from './auth'
import { z } from 'zod'
import { randomUUID } from 'crypto'
import type { Prisma } from '@prisma/client'
export const publicWhere = {
  status: 'published',
  blocked: false,
  store: { status: 'approved', owner: { disabled: false } },
  category: { active: true },
  variants: { some: { active: true } },
} satisfies Prisma.ProductWhereInput
export const pictures = { orderBy: { position: 'asc' } } as const
export const variants = { where: { active: true }, orderBy: { price: 'asc' } } as const
export const details = {
  photos: pictures,
  variants,
  category: true,
  store: { select: { name: true } },
}
export type Item = Prisma.ProductGetPayload<{ include: typeof details }>
export const paise = z
  .string()
  .regex(/^\d{1,7}(\.\d{1,2})?$/, 'Enter rupees up to two decimals')
  .transform((s) => {
    const [a, b = ''] = s.split('.')
    return Number(a) * 100 + Number(b.padEnd(2, '0'))
  })
const short = z.string().trim().min(1).max(100)
const variant = z.object({
  id: z.string().optional(),
  sku: short,
  color: short,
  size: short,
  price: paise,
  mrp: paise,
  stock: z.coerce.number().int().min(0).max(100000),
  low: z.coerce.number().int().min(0).max(100000),
  before: z.number().optional(),
})
const photo = z.object({ url: z.string().max(500), alt: short, color: z.string().max(100) })
export async function adjust(t: Tx, variantId: string, change: number, reason: string) {
  if (!change) return
  const { count } = await t.variant.updateMany({
    where: { id: variantId, stock: { gte: Math.max(0, -change) } },
    data: { stock: { increment: change } },
  })
  ensure(count, 'Insufficient stock. Refresh your cart.')
  await t.adjustment.create({ data: { variantId, change, reason } })
}
export async function listing(d: Input, u: Actor | null) {
  const store = storeOf(u)
  if (d.archive) {
    const r = await db.product.updateMany({
      where: { id: d.archive, storeId: store.id },
      data: { status: 'archived' },
    })
    ensure(r.count)
    return { message: 'Archived' }
  }
  const data = z
    .object({
      title: short,
      categoryId: short,
      description: z.string().trim().min(8).max(3000),
      manufacturer: short,
      brand: short,
      subcategory: short,
      specs: z.string().min(2).max(1000),
      shipping: short,
      warranty: short,
      returns: short,
      dimensions: short,
      weight: short,
      tax: short,
      cost: paise,
      status: z.enum(['published', 'draft']),
    })
    .parse(d)
  ensure(
    data.status !== 'published' || store.status === 'approved',
    'Save a draft until your store is approved.',
  )
  const rows = z.array(variant).min(1).max(30).parse(JSON.parse(d.variants))
  const photos = z.array(photo).min(1).max(10).parse(JSON.parse(d.photos))
  ensure(
    new Set(photos.map((p) => p.url)).size === photos.length,
    'Choose a different photo for each view.',
  )
  ensure(new Set(rows.map((v) => v.sku)).size === rows.length, 'Duplicate SKU')
  await db.$transaction(
    async (t) => {
      const prev = d.id
        ? await t.product.findFirst({
            where: { id: d.id, storeId: store.id },
            include: { variants: true, photos: true },
          })
        : null
      ensure(!d.id || prev)
      for (const p of photos)
        ensure(
          prev?.photos.some((old) => old.url === p.url) ||
            (demo && /^\/(?:[0-9]|[1-4][0-9])\.webp$/.test(p.url)) ||
            (await t.asset.findFirst({ where: { storeId: store.id, url: p.url } })),
          'Choose an uploaded image',
        )
      const item = prev
        ? await t.product.update({ where: { id: prev.id }, data })
        : await t.product.create({ data: { ...data, storeId: store.id, slug: randomUUID() } })
      await t.photo.deleteMany({ where: { productId: item.id } })
      await t.photo.createMany({
        data: photos.map((p, position) => ({ ...p, position, productId: item.id })),
      })
      await t.variant.updateMany({ where: { productId: item.id }, data: { active: false } })
      for (const { id, stock, before, ...v } of rows) {
        ensure(v.price > 0 && v.mrp >= v.price, 'Check MRP and price')
        const old = prev?.variants.find((x) => x.id === id)
        ensure(!id || (old && old.stock === before), 'Inventory changed. Reload before saving.')
        const saved = old
          ? await t.variant.update({ where: { id: old.id }, data: { ...v, active: true } })
          : await t.variant.create({ data: { ...v, productId: item.id } })
        await adjust(t, saved.id, stock - saved.stock, 'Seller edit')
      }
    },
    { isolationLevel: 'Serializable' },
  )
  return { go: '/seller/products' }
}
export function filters(q: Input): Prisma.ProductWhereInput {
  const text = q.q?.trim().slice(0, 80)
  const query = { contains: text, mode: 'insensitive' } as const
  const maximum = paise.safeParse(q.max)
  return {
    ...publicWhere,
    storeId: q.store || undefined,
    categoryId: q.category || undefined,
    brand: q.brand || undefined,
    rating: { gte: [1, 2, 3, 4, 5].includes(Number(q.rating)) ? Number(q.rating) * 10 : 0 },
    ...(text
      ? {
          OR: [
            { title: query },
            { brand: query },
            { category: { name: query } },
            { subcategory: query },
          ],
        }
      : {}),
    variants: {
      some: {
        active: true,
        color: q.color || undefined,
        size: q.size || undefined,
        stock: q.available ? { gt: 0 } : undefined,
        price: {
          lte: maximum.success ? maximum.data : undefined,
          ...(q.deals ? { lt: db.variant.fields.mrp } : {}),
        },
      },
    },
  }
}
