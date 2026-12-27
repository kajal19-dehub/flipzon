'use client'
import Script from 'next/script'
import { useState } from 'react'
import { send } from './form'
import { useRouter } from 'next/navigation'
declare global {
  interface Window {
    Razorpay: new (o: Record<string, unknown>) => { open: () => void }
  }
}
export function Pay({ id, order, keyId }: { id: string; order: string; keyId: string }) {
  const [ready, set] = useState(false),
    [error, note] = useState('')
  const router = useRouter()
  return (
    <>
      <p>Choose your preferred payment method in Razorpay. This is a test payment.</p>
      <Script
        src="https://checkout.razorpay.com/v1/checkout.js"
        onReady={() => set(true)}
        onError={() => note('Checkout failed to load. Refresh to retry.')}
      />
      <button
        disabled={!ready}
        className="btn"
        onClick={() =>
          new window.Razorpay({
            key: keyId,
            order_id: order,
            name: 'Flipzon · Test',
            handler: async (response: Record<string, string>) => {
              try {
                const result = await send('confirm', { ...response, id })
                router.push(result.go!)
                router.refresh()
              } catch {
                note('Unable to verify. Check payment status before retrying.')
              }
            },
            modal: { ondismiss: () => note('Checkout closed. You can check status or retry.') },
          }).open()
        }
      >
        Choose payment method in Razorpay
      </button>
      {error && <span role="alert">{error}</span>}
    </>
  )
}
