'use client'
import { createContext, useContext, useState, useTransition, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { Heart } from 'lucide-react'
import Link from 'next/link'
import { send, useReady } from './form'

const Wishlist = createContext<Record<string, string> | null>(null)
export function WishlistProvider({
  saved,
  children,
}: {
  saved: Record<string, string> | null
  children: ReactNode
}) {
  return <Wishlist.Provider value={saved}>{children}</Wishlist.Provider>
}
export function WishButton({
  productId,
  id,
  compact = false,
}: {
  productId: string
  id: string
  compact?: boolean
}) {
  const items = useContext(Wishlist)
  const router = useRouter()
  const ready = useReady()
  const [busy, start] = useTransition()
  const [error, fail] = useState('')
  if (!items) return null
  const saved = items[productId]
  const label = saved ? 'Remove from wishlist' : 'Add to wishlist'
  return (
    <div className={compact ? 'wish floating-wish' : 'wish'}>
      <button
        type="button"
        className="icon"
        disabled={!ready || busy}
        aria-label={label}
        title={label}
        aria-pressed={!!saved}
        onClick={() =>
          start(async () => {
            fail('')
            try {
              await send(saved ? 'remove' : 'pick', { kind: 'wishlist', variantId: saved || id })
              router.refresh()
            } catch (e) {
              fail(e instanceof Error ? e.message : 'Please retry')
            }
          })
        }
      >
        <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      </button>
      {!compact && saved && <Link href="/wishlist">View wishlist</Link>}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
