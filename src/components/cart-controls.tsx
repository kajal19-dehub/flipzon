'use client'
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus, Trash2 } from 'lucide-react'
import { send, useReady } from './form'

export function CartControls({ id, qty, stock }: { id: string; qty: number; stock: number }) {
  const ready = useReady()
  const [pending, start] = useTransition()
  const [error, note] = useState('')
  const router = useRouter()
  const disabled = !ready || pending
  function change(next: number) {
    start(async () => {
      note('')
      try {
        await send(next ? 'quantity' : 'remove', { kind: 'cart', variantId: id, qty: String(next) })
        start(() => router.refresh())
      } catch (e) {
        note(e instanceof Error ? e.message : 'Unable to update cart.')
      }
    })
  }
  return (
    <div className="cart-controls" aria-busy={pending}>
      <div className="cart-quantity">
        <button
          disabled={disabled || qty <= 1}
          aria-label="Decrease quantity"
          onClick={() => change(Math.min(qty - 1, stock || qty))}
        >
          <Minus size={16} />
        </button>
        <output aria-label="Quantity">{qty}</output>
        <button
          disabled={disabled || qty >= Math.min(20, stock)}
          aria-label="Increase quantity"
          onClick={() => change(qty + 1)}
        >
          <Plus size={16} />
        </button>
      </div>
      <button disabled={disabled} onClick={() => change(0)}>
        <Trash2 size={15} />
        Remove
      </button>
      {qty > stock && <small>{stock ? stock + ' left' : 'Out of stock'}</small>}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
