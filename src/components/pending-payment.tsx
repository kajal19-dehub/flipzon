'use client'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { send, useReady } from './form'

export function PendingPayment({
  id,
  remaining,
  children,
  backToCart = false,
}: {
  id: string
  remaining: number
  children: ReactNode
  backToCart?: boolean
}) {
  const router = useRouter()
  const ready = useReady()
  const active = useRef(false)
  const [confirm, setConfirm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [elapsed, setElapsed] = useState(remaining <= 0)
  const close = useCallback(
    async (auto: boolean) => {
      if (active.current) return
      active.current = true
      setBusy(true)
      setError('')
      try {
        const result = await send(auto ? 'expire-payment' : 'cancel-payment', { id })
        if (result.go) router.replace(result.go)
        else if (backToCart) router.replace('/cart')
        router.refresh()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Could not check payment status. Try again.')
        setBusy(false)
        setConfirm(false)
        active.current = false
      }
    },
    [id, backToCart, router],
  )
  useEffect(() => {
    const timer = setTimeout(
      () => {
        setElapsed(true)
        void close(true)
      },
      Math.max(0, remaining) + 250,
    )
    return () => clearTimeout(timer)
  }, [remaining, close])
  return (
    <div className="pending-actions">
      {busy ? (
        <span role="status">Checking payment status…</span>
      ) : confirm ? (
        <>
          <span>Cancel this payment? Your items will stay in the cart.</span>
          <button type="button" className="cancel-payment" onClick={() => setConfirm(false)}>
            Keep payment
          </button>
          <button type="button" className="btn" onClick={() => close(false)}>
            Yes, cancel payment
          </button>
        </>
      ) : elapsed ? (
        <button type="button" className="btn" disabled={!ready} onClick={() => close(true)}>
          Check expired payment
        </button>
      ) : (
        <>
          {children}
          <button
            type="button"
            className="cancel-payment"
            disabled={!ready}
            onClick={() => {
              setError('')
              setConfirm(true)
            }}
          >
            Cancel payment
          </button>
        </>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  )
}
