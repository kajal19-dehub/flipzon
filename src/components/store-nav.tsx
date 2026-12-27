'use client'
import { useState } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, ShoppingBag, Search, X, UserRound, ArrowUpRight } from 'lucide-react'
import { SearchBox, Theme } from './motion'
import { FlipzonLogo } from './ui'
import { categories } from '@/lib/shared'

const links = [
  ['Shop all', '/shop'],
  ['Women', '/shop/women'],
  ['Men', '/shop/men'],
  ['Accessories', '/shop/accessories'],
  ['Lookbook', '/lookbook'],
  ['About', '/about'],
]
function Panel({ search, account }: { search?: boolean; account: string }) {
  const [open, set] = useState(false)
  const title = search ? 'Search' : 'Shop'
  return (
    <Dialog.Root open={open} onOpenChange={set}>
      <Dialog.Trigger className={search ? 'find-link' : 'shop-link'} aria-label={title}>
        {search ? (
          <>
            <Search size={17} />
            <span>Search</span>
          </>
        ) : (
          <>
            <Menu size={20} strokeWidth={1.6} />
            <span>Shop</span>
          </>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="nav-overlay" />
        <Dialog.Content
          className="nav-panel"
          aria-describedby={undefined}
          onClick={(e) => {
            if ((e.target as Element).closest('a')) set(false)
          }}
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          {search ? (
            <SearchBox />
          ) : (
            <div className="shop-menu">
              <div>
                {links.map(([label, url]) => (
                  <Link key={url} href={url}>
                    {label}
                  </Link>
                ))}
              </div>
              <div>
                <Link href="/products">
                  All products <ArrowUpRight size={16} />
                </Link>
                <Link href="/discover">Discover</Link>
                <Link href="/deals">Deals</Link>
                {categories.map((c) => (
                  <Link key={c} href={'/categories/' + c.toLowerCase()}>
                    {c}
                  </Link>
                ))}
              </div>
              <div>
                {account ? (
                  <Link href={account}>Account</Link>
                ) : (
                  <>
                    <Link href="/login">Login</Link>
                    <Link href="/signup">Sign up</Link>
                  </>
                )}
                <Link href="/wishlist">Wishlist</Link>
                <Link href="/orders">Orders</Link>
                <Link href="/returns">Returns</Link>
                <Link href="/help">Help</Link>
                <Link href="/sell">Sell on Flipzon</Link>
              </div>
            </div>
          )}
          <Dialog.Close aria-label={'Close ' + title} className="panel-close">
            <X />
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function StoreNav({ account, count }: { account: string; count: number }) {
  const page = usePathname()
  const hideLogin = !account && (page === '/cart' || page.startsWith('/checkout'))
  return (
    <header id="top" className="mast">
      <nav aria-label="Collections">
        <Panel account={account} />
        <Link className="wide-nav" href="/shop/women">
          Women
        </Link>
        <Link className="wide-nav" href="/shop/men">
          Men
        </Link>
        <Link className="wide-nav" href="/shop/accessories">
          Accessories
        </Link>
      </nav>
      <FlipzonLogo />
      <div className="nav-tools">
        <Theme />
        <Panel account={account} search />
        {!hideLogin &&
          (account ? (
            <Link href={account} className="account-link" aria-label="Account">
              <UserRound size={18} />
              <span>Account</span>
            </Link>
          ) : (
            <>
              <Link href="/login" aria-label="Login" className="account-link">
                <UserRound size={18} />
                <span>Login</span>
              </Link>
              <Link href="/signup" className="wide-nav">
                Sign up
              </Link>
            </>
          ))}
        <Link href="/cart" className="bag-link" aria-label={'Bag (' + count + ')'}>
          <ShoppingBag size={18} />
          <span>Bag</span> ({count})
        </Link>
      </div>
    </header>
  )
}
