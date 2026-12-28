'use client'
import { useEffect, useRef, useState } from 'react'
import { send } from './form'
import { useRouter } from 'next/navigation'
export function Merge() {
  const router = useRouter(),
    started = useRef(false)
  const [error, fail] = useState(false)
  useEffect(() => {
    if (!started.current) {
      started.current = true
      send('merge', {})
        .then(() => router.refresh())
        .catch(() => fail(true))
    }
  }, [router])
  return error ? (
    <button onClick={() => location.reload()}>Saved items sync failed. Retry</button>
  ) : (
    <p role="status">Syncing available items…</p>
  )
}
