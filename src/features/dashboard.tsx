import Link from 'next/link'
import {
  ArrowRight,
  BadgeCheck,
  Boxes,
  ChevronRight,
  CircleHelp,
  Heart,
  MailCheck,
  MapPin,
  Package,
  Percent,
  ShoppingBag,
  Store,
  Undo2,
  UserRound,
} from 'lucide-react'
import { ProductGrid, sellerProducts } from './edition'
import { db, money, paymentLabel } from '@/lib/db'
import { Logout } from '@/components/form'
import { PhotoView } from '@/components/gallery'
import type { Actor } from './auth'
import { emailConfigured } from './mail'
import { StoreForm } from './account'
import './dashboard.css'

type Identity = { name: string; role: string }
function Heading({ account, pending = false }: { account: Identity; pending?: boolean }) {
  const seller = account.role === 'seller'
  return (
    <div className="box between dashboard-hero">
      <div className="stack">
        <span className="label">
          {seller ? <Store size={17} /> : <ShoppingBag size={17} />}
          {seller ? 'Seller studio' : 'Buyer account'}
        </span>
        <h1>{seller ? 'Seller dashboard' : 'My dashboard'}</h1>
        <div className="row dashboard-name">
          <span aria-hidden="true">{account.name.slice(0, 1).toUpperCase()}</span>
          <strong>{account.name}</strong>
          {!pending && <BadgeCheck size={19} aria-label="Email verified" />}
        </div>
      </div>
      <div className="row">
        {!pending && (
          <Link className="btn" href="/profile">
            <UserRound size={17} />
            Manage account
          </Link>
        )}
        <Logout />
      </div>
    </div>
  )
}

const browse = [
  ['Browse products', '/products', Boxes],
  ['Today’s deals', '/deals', Percent],
  ['Shopping cart', '/cart', ShoppingBag],
  ['Help centre', '/help', CircleHelp],
] as const

function Pending({ account }: { account: Identity }) {
  const seller = account.role === 'seller'
  return (
    <>
      <div className="box between verification-panel">
        <div className="stack">
          <h2>
            <MailCheck />
            Verify your email
          </h2>
          <p>
            {emailConfigured()
              ? 'Open the verification email and confirm your address within 30 minutes.'
              : 'Email delivery is temporarily unavailable. Request a new link later.'}{' '}
            Then sign in to{' '}
            {seller
              ? 'set up your store and manage listings.'
              : 'access your orders, wishlist and saved addresses.'}
          </p>
        </div>
        <div className="stack">
          <Link href="/verify-email">
            Request a new link <ChevronRight size={17} />
          </Link>
          <Link href={seller ? '/login?intent=seller' : '/login'}>
            Sign in after verification <ArrowRight size={17} />
          </Link>
        </div>
      </div>
      {seller ? (
        <div className="box stack">
          <h2>Prepare your store</h2>
          <p>
            Have your store name, mobile number and business address with PIN code ready. You can
            submit them for review after verification.
          </p>
          <Link href="/help#Selling">
            Seller help <ArrowRight size={16} />
          </Link>
        </div>
      ) : (
        <div className="dashboard-links">
          {browse.map(([title, href, Icon]) => (
            <Link key={href} className="box" href={href}>
              <Icon />
              {title}
              <ChevronRight size={17} />
            </Link>
          ))}
        </div>
      )}
    </>
  )
}

async function Purchases({ buyer }: { buyer: Actor }) {
  const userId = buyer.id
  const [orders, orderCount, addresses, picks, newItems] = await Promise.all([
    db.purchase.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 3,
      select: {
        id: true,
        createdAt: true,
        total: true,
        status: true,
        parcels: {
          select: {
            status: true,
            lines: {
              select: {
                title: true,
                qty: true,
                variant: {
                  select: {
                    product: { select: { photos: { take: 1, orderBy: { position: 'asc' } } } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    db.purchase.count({ where: { userId } }),
    db.address.count({ where: { userId } }),
    db.pick.groupBy({
      by: ['kind'],
      where: { userId, kind: { in: ['cart', 'wishlist'] } },
      _sum: { qty: true },
    }),
    sellerProducts(undefined, 4),
  ])
  const total = (kind: string) => picks.find((p) => p.kind === kind)?._sum.qty ?? 0
  const items = [
    ['Orders', '/orders', Package, orderCount],
    ['Wishlist', '/wishlist', Heart, total('wishlist')],
    ['Cart', '/cart', ShoppingBag, total('cart')],
    ['Addresses', '/addresses', MapPin, addresses],
  ] as const
  return (
    <>
      <div className="dashboard-links">
        {items.map(([name, url, Icon, count]) => (
          <Link key={url} className="box" href={url}>
            <Icon size={21} />
            <span>{name}</span>
            <strong>{count}</strong>
          </Link>
        ))}
      </div>
      <div className="dashboard-body">
        <section className="box stack">
          <div className="between">
            <h2>Recent orders</h2>
            {orders.length > 0 && (
              <Link href="/orders">
                All orders <ArrowRight size={16} />
              </Link>
            )}
          </div>
          {!orders.length && (
            <div className="stack">
              <p>Your first order will appear here.</p>
              <Link href="/products" className="btn">
                Explore products <ArrowRight size={17} />
              </Link>
            </div>
          )}
          {orders.map((order) => {
            const lines = order.parcels.flatMap((p) => p.lines)
            const photo = lines[0]?.variant.product.photos[0]
            const count = lines.reduce((sum, line) => sum + line.qty, 0)
            const statuses = [...new Set(order.parcels.map((p) => p.status))].join(' / ')
            return (
              <Link className="dashboard-order" key={order.id} href={'/orders/' + order.id}>
                {photo ? <PhotoView p={photo} /> : <Package size={32} />}
                <span>
                  <strong>
                    {lines[0]?.title || 'Order ' + order.id}
                    {count > 1 ? ' + ' + (count - 1) + ' more' : ''}
                  </strong>
                  <small>
                    {order.createdAt.toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    · {order.status === 'paid' && statuses ? statuses : paymentLabel(order.status)}
                  </small>
                </span>
                <strong>{money(order.total)}</strong>
                <ChevronRight size={16} />
              </Link>
            )
          })}
        </section>
        <aside className="box stack">
          <h2>Quick links</h2>
          <Link href="/returns/purchases">
            <Undo2 size={18} />
            Returns & refunds
          </Link>
          <Link href="/recent">
            <Boxes size={18} />
            Recently viewed
          </Link>
          <Link href="/compare">
            <ShoppingBag size={18} />
            Compare products
          </Link>
          <Link href="/help">
            <CircleHelp size={18} />
            Help centre
          </Link>
          <Link className="btn" href="/products">
            Shop now <ArrowRight size={17} />
          </Link>
        </aside>
      </div>
      {newItems.length > 0 && (
        <section className="stack">
          <div className="between">
            <h2>New from sellers</h2>
            <Link href="/shop">
              Shop all <ArrowRight size={16} />
            </Link>
          </div>
          <ProductGrid items={newItems} />
        </section>
      )}
    </>
  )
}

export function Dashboard({ account, buyer }: { account: Identity; buyer?: Actor }) {
  return (
    <div className="dashboard stack">
      <Heading account={account} pending={!buyer} />
      {buyer ? <Purchases buyer={buyer} /> : <Pending account={account} />}
    </div>
  )
}

export function SellerSetup({ u }: { u: Actor }) {
  return (
    <div className="dashboard stack">
      <Heading account={u} />
      <div className="dashboard-body">
        <StoreForm u={u} />
        <aside className="box stack">
          <h2>Next steps</h2>
          <p>
            Send your store details for approval. You can prepare product drafts while your
            application is under review.
          </p>
          <Link href="/help#Selling">
            Seller help <ArrowRight size={17} />
          </Link>
        </aside>
      </div>
    </div>
  )
}
