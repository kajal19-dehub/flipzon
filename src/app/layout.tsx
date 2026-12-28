import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowUp } from 'lucide-react'
import { FlipzonLogo } from '@/components/ui'
import { StoreNav } from '@/components/store-nav'
import { home } from '@/lib/shared'
import { Merge } from '@/components/merge'
import { WishlistProvider } from '@/components/wishlist'
import { guestLines, hasGuest, guestWishlist } from '@/features/guest'
import { Savia } from '@/components/savia'
import { current, pendingAccount } from '@/lib/session'
import { db } from '@/lib/db'
import '@fontsource-variable/dm-sans'
import '@fontsource/dm-serif-display'
import '@fontsource/dm-serif-display/latin-400-italic.css'
import './style.css'
import './products.css'
import './cart.css'
import './edition.css'
export const metadata = {
  title: 'Flipzon — City in Motion',
  description: 'Explore Flipzon collections, seasonal looks and independent stores across India.',
}
export const dynamic = 'force-dynamic'
export default async function Layout({ children }: { children: ReactNode }) {
  const user = await current()
  const role = user?.role
  const dashboardRole = role || (await pendingAccount())?.role
  const ids = user ? [] : await guestWishlist()
  const saved = user
    ? user.role === 'buyer'
      ? (
          await db.pick.findMany({
            where: { userId: user.id, kind: 'wishlist' },
            select: { variant: { select: { productId: true, id: true } } },
          })
        ).map((row) => row.variant)
      : null
    : ids.length
      ? await db.variant.findMany({
          where: { id: { in: ids } },
          select: { productId: true, id: true },
        })
      : []
  const count = user
    ? (await db.pick.aggregate({ where: { kind: 'cart', userId: user.id }, _sum: { qty: true } }))
        ._sum.qty || 0
    : (await guestLines()).reduce((sum, l) => sum + l.qty, 0)
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: "try{document.documentElement.dataset.mode=localStorage.mode||'System'}catch{}",
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <StoreNav account={dashboardRole ? home(dashboardRole) : ''} count={count} />
        <WishlistProvider
          saved={saved && Object.fromEntries(saved.map((v) => [v.productId, v.id]))}
        >
          <main className="wrap" id="main">
            {role === 'buyer' && (await hasGuest()) && <Merge />}
            {children}
          </main>
        </WishlistProvider>
        <footer className="store-footer">
          <div className="foot-grid">
            <FlipzonLogo />
            <div>
              <strong>Shop</strong>
              <Link href="/shop">Shop all</Link>
              <Link href="/shop/women">Women</Link>
              <Link href="/shop/men">Men</Link>
              <Link href="/shop/accessories">Accessories</Link>
              <Link href="/products">All products</Link>
            </div>
            <div>
              <strong>Flipzon</strong>
              <Link href="/lookbook">Lookbook</Link>
              <Link href="/about">About</Link>
              <Link href="/size-guide">Size guide</Link>
              <Link href="/wishlist">Wishlist</Link>
              <Link href="/sell">Sell on Flipzon</Link>
            </div>
            <div>
              <strong>Support</strong>
              <Link href="/returns">Returns</Link>
              <Link href="/help#Terms">Terms &amp; Privacy</Link>
              <Link href="/help">Help</Link>
              <Link href="/contact">Contact</Link>
              <Link href="/help#Newsletter">Newsletter</Link>
            </div>
            <div className="back-up">
              <a href="#top">
                Return to top <ArrowUp size={15} />
              </a>
              <Savia key={role} />
            </div>
          </div>
          <div className="foot-meta">
            <span>© {new Date().getFullYear()} Flipzon</span>
            <span>India (INR ₹)</span>
          </div>
        </footer>
      </body>
    </html>
  )
}
