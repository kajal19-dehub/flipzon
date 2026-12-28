'use client'
import { useState, useEffect, useRef } from 'react'
import { send, Form, useReady } from './form'
import { Heart, ShoppingBag, X } from 'lucide-react'
import * as Dialog from '@radix-ui/react-dialog'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { money } from '@/lib/shared'
import type { cartPreview } from '@/features/shopping'
export function Actions({
  id,
  stock,
  detail = false,
  saveRecent = false,
}: {
  id: string
  stock: number
  detail?: boolean
  saveRecent?: boolean
}) {
  const router = useRouter(),
    ready = useReady(),
    trigger = useRef<HTMLButtonElement>(null)
  const [open, toggle] = useState(false),
    [msg, note] = useState(''),
    [busy, set] = useState(false)
  const [item, setItem] = useState<ReturnType<typeof cartPreview>>()
  const seen = useRef('')
  useEffect(() => {
    if (saveRecent && seen.current !== id) {
      seen.current = id
      send('recent', { variantId: id }).catch(() =>
        note('Sign in as a buyer to save recent views.'),
      )
    }
  }, [saveRecent, id])
  async function pick(kind: string) {
    set(true)
    try {
      const result = await send('pick', { kind, variantId: id })
      note(result.message || 'Saved')
      if (kind === 'cart') {
        setItem(result.item)
        toggle(true)
      }
      router.refresh()
    } catch (e) {
      if (e instanceof Error && e.message === 'Access denied') router.push('/login')
      else note(e instanceof Error ? e.message : 'Please retry')
    } finally {
      set(false)
    }
  }
  return (
    <div className="stack">
      <div className="row">
        <Dialog.Root open={open} onOpenChange={toggle}>
          <button
            type="button"
            ref={trigger}
            className="btn"
            disabled={!ready || busy || !stock}
            onClick={() => pick('cart')}
          >
            <ShoppingBag size={16} />
            Add to cart
          </button>
          <Dialog.Portal>
            <Dialog.Overlay className="overlay" />
            <Dialog.Content
              onCloseAutoFocus={(e) => {
                e.preventDefault()
                trigger.current?.focus()
              }}
              className="drawer stack"
            >
              <div className="between">
                <Dialog.Title>Added to cart</Dialog.Title>
                <Dialog.Close aria-label="Close">
                  <X />
                </Dialog.Close>
              </div>
              <Dialog.Description className="drawer-product">
                {item && (
                  <>
                    {item.image && (
                      <Image unoptimized width={85} height={85} src={item.image} alt={item.title} />
                    )}
                    <span>
                      <strong>{item.title}</strong>
                      <br />
                      {item.color} · {item.size}
                      <br />
                      {money(item.price)} × {item.qty} ={' '}
                      <strong>{money(item.price * item.qty)}</strong>
                    </span>
                  </>
                )}
              </Dialog.Description>
              <Link className="btn" href="/checkout" onClick={() => toggle(false)}>
                Buy now
              </Link>
              <Link className="btn" href="/cart" onClick={() => toggle(false)}>
                Review cart
              </Link>
              <Dialog.Close>Keep shopping</Dialog.Close>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <button
          className="icon"
          disabled={busy}
          aria-label="Toggle wishlist"
          onClick={() => pick('wishlist')}
        >
          <Heart size={18} />
        </button>
        {detail && (
          <button disabled={busy} onClick={() => pick('compare')}>
            + Compare
          </button>
        )}
      </div>
      {msg && (
        <small className="enter" role="status">
          {msg} {detail && <Link href="/compare">Comparison</Link>}
        </small>
      )}
    </div>
  )
}
export function Review({ productId }: { productId: string }) {
  return (
    <details>
      <summary>Review your purchase</summary>
      <Form op="review" label="Post review" values={{ productId }}>
        <label>
          Stars
          <select name="stars">
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <textarea required name="body" aria-label="Review" minLength={5} />
      </Form>
    </details>
  )
}
