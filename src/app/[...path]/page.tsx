import { Shop, Lookbook, About } from '@/features/edition'
import { Cart } from '@/features/cart'
import { guestOwner } from '@/features/guest'
import { Console } from '@/features/console'
import { Savia } from '@/components/savia'
import { Studio } from '@/features/studio'
import { History } from '@/features/history'
import { PaymentPage } from '@/features/checkout'
import { Buyer, SavedItems } from '@/features/buyer'
import { Catalog, Listings } from '@/features/shop'
import { redirect, notFound } from 'next/navigation'
import { current, pendingAccount } from '@/lib/session'
import { home } from '@/lib/shared'
import { AuthScreen, Profile, StoreForm } from '@/features/account'
import { Portal } from '@/components/portal'
import { Logout } from '@/components/form'
import { Dashboard, SellerSetup } from '@/features/dashboard'
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ path: string[] }>
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const { path } = await params,
    [root, sub, id] = path
  const q = Object.fromEntries(
    Object.entries(await searchParams).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  )
  if (root === 'shop' && path.length <= 2) return <Shop sub={sub} sort={q.sort} />
  if (root === 'lookbook' && !sub) return <Lookbook />
  if ((root === 'about' || root === 'size-guide') && !sub)
    return <About size={root === 'size-guide'} />
  if (q.page && !/^[1-9][0-9]{0,4}$/.test(q.page)) notFound()
  if (
    [
      'signup',
      'login',
      'verify-email',
      'forgot-email',
      'forgot-password',
      'reset-password',
    ].includes(root)
  )
    return <AuthScreen op={root} q={q} />
  if (['products', 'search', 'categories', 'deals'].includes(root))
    return <Catalog root={root} sub={sub} q={q} />
  const u = await current()
  if (!u && root === 'wishlist') return <SavedItems kind="wishlist" />
  if ((!u || u.role === 'buyer') && ['cart', 'checkout', 'orders'].includes(root)) {
    const owner = u ? { userId: u.id } : await guestOwner()
    if (root === 'checkout' && sub) {
      if (!owner) notFound()
      return <PaymentPage owner={owner} id={q.id} />
    }
    if (root !== 'orders')
      return <Cart owner={owner} checkout={root === 'checkout'} code={q.code?.trim() || ''} />
    if (owner) return <History owner={owner} id={sub} />
  }
  if (!u) {
    const pending = await pendingAccount()
    if (pending) {
      if ('/' + path.join('/') !== home(pending.role)) redirect(home(pending.role))
      return <Dashboard account={pending} />
    }
  }
  if (!u) redirect('/login' + (root === 'seller' ? '?intent=seller' : ''))
  if (root === 'welcome' || (root === 'dashboard' && u.role !== 'buyer')) redirect(home(u.role))
  if (root === 'dashboard' && !sub) return <Dashboard account={u} buyer={u} />
  if (['wishlist', 'recent', 'compare', 'addresses'].includes(root)) {
    if (u.role !== 'buyer') redirect('/profile')
    return <Buyer u={u} root={root} />
  }
  if (root === 'profile') return <Profile u={u} />
  if (root === 'seller' || root === 'admin') {
    if (u.role !== root) notFound()
    if (root === 'admin')
      return (
        <Portal role={root}>
          <Console sub={sub} q={q} u={u} />
        </Portal>
      )
    if (!u.store && sub === 'dashboard') return <SellerSetup u={u} />
    if (!u.store && sub !== 'onboarding') redirect('/seller/dashboard')
    if (root === 'seller' && sub === 'savia')
      return (
        <Portal role={root}>
          <h1>Savia</h1>
          <Savia inline />
        </Portal>
      )
    if (root === 'seller' && sub === 'products')
      return (
        <Portal role={root}>
          <Listings u={u} id={id} q={q} />
        </Portal>
      )
    if (root === 'seller' && !['settings', 'onboarding'].includes(sub))
      return (
        <Portal role={root}>
          <Studio u={u} sub={sub} q={q} id={id} />
        </Portal>
      )
    return (
      <Portal role={root}>
        {sub === 'onboarding' || sub === 'settings' ? (
          <StoreForm u={u} />
        ) : (
          <>
            <h1>{u.store?.name || 'Operations'}</h1>
            <p>{u.store?.status}</p>
            <Logout />
          </>
        )}
      </Portal>
    )
  }
  notFound()
}
