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
  if (/seller|listing|store|stock/i.test(q))
    return 'Apply through Become a seller. Save drafts in Products while waiting for approval. Inventory shows your low-stock items.'
  if (/wish\s?list/i.test(q))
    return 'Tap the heart to save a product. Open Wishlist to review your picks, remove them or add them to your cart.'
  if (/account|login|password/i.test(q))
    return 'Open Account to manage your details or addresses. Use Forgot password on the login page to reset your password.'
  return 'I can find items by name and budget, track orders and explain returns. Try “Gifts under ₹2000”.'
}
const help =
  /return|refund|cancel|shipping|delivery|account|password|login|wish\s?list|seller setup/i
export function localAnswer(u: Actor | null, q: string, cards: Fact[]) {
  if (u?.role === 'seller') {
    if (!u.store) return faq('seller setup')
    if (/draft|listing/i.test(q))
      return 'Start a draft in Seller Studio → Products. Include fit, fabric, photos and sizes. Publish once your store is approved.'
    return 'Here is your store summary and inventory, starting with the lowest stock.'
  }
  if (help.test(q)) return faq(q)
  if (/\b(orders?|shipment|tracking)\b/i.test(q))
    return cards.length
      ? 'Open an order to view its shipment timeline.'
      : u
        ? 'No orders found for your account.'
        : 'Sign in to see your orders or use the browser you used at guest checkout.'
  if (!cards.length)
    return /^(hi|hello|hey|help)\b/i.test(q)
      ? faq('')
      : 'I couldn’t find that in stock. Try a shorter product name or a higher budget.'
  return (
    'I found ' +
    cards.length +
    (cards.length === 1 ? ' in-stock match.' : ' in-stock matches, lowest price first.') +
    ' Open a product for sizes and photos.'
  )
}
export type Fact = { label: string; href: string }
export async function facts(u: Actor | null, q: string): Promise<Fact[]> {
  if (u?.role === 'seller') {
    if (!u.store) return []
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
  if (help.test(q)) return []
  const budget = Number(
    q
      .replaceAll(',', '')
      .match(
        /(?:under|below|less than|budget|within|up to|₹|rs\.?|inr)\s*(?:₹|rs\.?)?\s*(\d{1,7})\b/i,
      )?.[1] || 10000000,
  )
  const words =
    q
      .toLowerCase()
      .match(/[a-z]{3,}/g)
      ?.filter(
        (w) =>
          ![
            'about',
            'and',
            'any',
            'are',
            'available',
            'below',
            'best',
            'budget',
            'buy',
            'can',
            'compare',
            'cost',
            'find',
            'for',
            'from',
            'get',
            'gift',
            'gifts',
            'give',
            'good',
            'have',
            'help',
            'her',
            'him',
            'ideas',
            'inr',
            'items',
            'less',
            'like',
            'looking',
            'need',
            'only',
            'options',
            'pick',
            'please',
            'price',
            'prices',
            'products',
            'range',
            'really',
            'recommend',
            'recommendations',
            'show',
            'some',
            'something',
            'stock',
            'suggest',
            'suggestions',
            'than',
            'that',
            'the',
            'under',
            'want',
            'what',
            'which',
            'with',
            'within',
            'would',
            'you',
            'your',
          ].includes(w),
      )
      .slice(0, 6) || []
  const matches = { active: true, price: { lte: budget * 100 }, stock: { gt: 0 } }
  const rows = await db.product.findMany({
    where: {
      ...publicWhere,
      variants: { some: matches },
      AND: words.map((w) => {
        const t = {
          contains: w.replace(/(ch|ss)es$/, '$1').replace(/(?<!s)s$/, ''),
          mode: 'insensitive' as const,
        }
        if (w === 'men' || w === 'women')
          return {
            OR: [
              { subcategory: { startsWith: w, mode: 'insensitive' as const } },
              { subcategory: { equals: 'unisex', mode: 'insensitive' as const } },
            ],
          }
        return {
          OR: [
            { title: t },
            { brand: t },
            { subcategory: t },
            { category: { name: t } },
            { variants: { some: { ...matches, color: t } } },
          ],
        }
      }),
    },
    select: {
      slug: true,
      title: true,
      variants: {
        where: matches,
        orderBy: [{ price: 'asc' }, { id: 'asc' }],
        take: 1,
        select: { price: true, color: true },
      },
    },
  })
  rows.sort((a, b) => a.variants[0].price - b.variants[0].price || a.title.localeCompare(b.title))
  return rows.slice(0, 6).map((p) => ({
    label: [p.title, money(p.variants[0].price), p.variants[0].color].join(' · '),
    href: '/products/' + p.slug,
  }))
}
