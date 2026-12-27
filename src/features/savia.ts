import { db, money, paymentLabel } from '@/lib/db'
import { Actor, storeOf } from './auth'
import { publicWhere } from './catalog'
import { metrics } from './seller'
export const enabled = () => !!(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL)
export function faq(q: string) {
  if (/return|refund|cancel/i.test(q))
    return 'Open Orders to cancel a placed or packed shipment. For delivered items, choose Returns then Return a purchase. Refund requests require review.'
  if (/delivery|order|shipping/i.test(q))
    return 'Your order details include each shipment’s tracking reference and timeline. Sign in and open Orders.'
  if (/seller|list|store|stock/i.test(q))
    return 'Apply through Become a seller. Save drafts in Products while waiting for approval. Inventory shows your low-stock items.'
  return 'I can explain how to track orders, request returns or set up a store. AI search and account lookups are unavailable in FAQ-only mode.'
}
export type Fact = { label: string; href: string }
export async function facts(u: Actor | null, q: string): Promise<Fact[]> {
  if (u?.role === 'seller') {
    const storeId = storeOf(u).id
    const m = await metrics(u, {})
    const stock = await db.variant.findMany({
      where: { active: true, product: { storeId } },
      select: { stock: true, sku: true, product: { select: { title: true, id: true } } },
      orderBy: { stock: 'asc' },
      take: 10,
    })
    return [
      {
        label:
          'Last 30 days · ' +
          m.orders +
          ' orders · net estimate ' +
          money(m.net) +
          ' · ' +
          m.low.length +
          ' low stock',
        href: '/seller/analytics',
      },
      ...stock.map((v) => ({
        label: v.product.title + ' · ' + v.sku + ' · ' + v.stock + ' available',
        href: '/seller/products/' + v.product.id + '/edit',
      })),
    ]
  }
  if (/\b(order[s]?|shipment|tracking)\b/i.test(q)) {
    if (!u || u.role !== 'buyer') return []
    const orders = await db.purchase.findMany({
      where: { userId: u.id },
      select: { id: true, status: true, parcels: { select: { status: true } } },
      orderBy: { createdAt: 'desc' },
      take: 6,
    })
    return orders.map((o) => ({
      label:
        'Order …' +
        o.id.slice(-6) +
        ' · ' +
        paymentLabel(o.status) +
        ' · ' +
        o.parcels.map((p) => p.status).join(', '),
      href: '/orders/' + o.id,
    }))
  }
  const budget = Number(
    q
      .replaceAll(',', '')
      .match(
        /(?:under|below|budget|within|up to|₹|rs\.?|inr)\s*(?:₹|rs\.?)?\s*(\d{1,7})\b/i,
      )?.[1] || 10000000,
  )
  const words =
    q
      .toLowerCase()
      .match(/[a-z]{4,}/g)
      ?.filter(
        (w) =>
          ![
            'show',
            'please',
            'under',
            'budget',
            'below',
            'within',
            'compare',
            'find',
            'gift',
            'gifts',
            'available',
            'recommend',
            'prices',
            'from',
            'with',
            'some',
            'best',
            'want',
            'ideas',
            'suggest',
          ].includes(w),
      )
      .slice(0, 6) || []
  const rows = await db.variant.findMany({
    where: {
      active: true,
      price: { lte: budget * 100 },
      stock: { gt: 0 },
      product: {
        ...publicWhere,
        ...(words.length
          ? {
              OR: words.flatMap((w) => {
                const t = { contains: w.replace(/s$/, ''), mode: 'insensitive' as const }
                return [{ title: t }, { brand: t }, { category: { name: t } }]
              }),
            }
          : {}),
      },
    },
    include: { product: true },
    orderBy: { price: 'asc' },
    take: 8,
  })
  return rows.map((v) => ({
    label:
      v.product.title +
      ' · ' +
      v.size +
      ' · ' +
      money(v.price) +
      ' · ' +
      v.stock +
      ' available · ' +
      v.product.specs.slice(0, 100),
    href: '/products/' + v.product.slug,
  }))
}
