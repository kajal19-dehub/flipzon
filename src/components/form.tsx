'use client'
import { useState, useSyncExternalStore } from 'react'
import type { cartPreview } from '@/features/shopping'
import { passwordMax } from '@/lib/shared'
import { Eye, EyeOff } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { signIn, signOut } from 'next-auth/react'
export async function send(op: string, data: Record<string, string>) {
  const res = await fetch('/api/do/' + op, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
  const result = await res.json()
  if (!res.ok) throw Error(result.error || 'Request failed')
  return result as {
    message?: string
    go?: string
    registration?: string
    item?: ReturnType<typeof cartPreview>
  }
}
export function Form({
  op,
  children,
  label,
  values = {},
  compact = false,
  returnToPurchases = false,
}: {
  op: string
  children?: React.ReactNode
  label: React.ReactNode
  values?: Record<string, string>
  compact?: boolean
  returnToPurchases?: boolean
}) {
  const ready = useReady()
  const [busy, set] = useState(false),
    [error, fail] = useState(''),
    [message, note] = useState('')
  const router = useRouter()
  return (
    <form
      method="post"
      className={compact ? 'inline-form' : 'stack'}
      onSubmit={async (e) => {
        e.preventDefault()
        if (busy) return
        const form = e.currentTarget
        const d = { ...values, ...Object.fromEntries(new FormData(form)) } as Record<string, string>
        if (op === 'verify-email' || op === 'reset-password')
          d.token = new URLSearchParams(location.hash.slice(1)).get('token') || ''
        set(true)
        fail('')
        note('')
        try {
          if (op === 'login' || op === 'signup') {
            const credentials =
              op === 'signup'
                ? { registration: (await send(op, d)).registration }
                : { email: d.email, password: d.password }
            const s = await signIn('credentials', { ...credentials, redirect: false })
            if (!s?.ok || s.error)
              throw Error(
                op === 'signup'
                  ? 'Check your verification email, then sign in.'
                  : 'Check your email and password, or try again later.',
              )
            router.replace(returnToPurchases ? '/returns/purchases' : '/dashboard')
            router.refresh()
            return
          }
          const result = await send(op, d)
          if (op === 'contact') form.reset()
          if (result.go) router.push(result.go)
          else note(result.message || 'Saved')
          router.refresh()
        } catch (e) {
          fail(e instanceof Error ? e.message : 'Try again')
        } finally {
          set(false)
        }
      }}
    >
      {children}
      <button type="submit" disabled={!ready || busy}>
        {busy ? 'Working…' : label}
      </button>
      {error && <span role="alert">{error}</span>}
      {message && (
        <span className="ok" role="status">
          {message}
        </span>
      )}
    </form>
  )
}
export function Password({
  name = 'password',
  label = 'Password',
  current = false,
}: {
  current?: boolean
  name?: string
  label?: string
}) {
  const [show, set] = useState(false)
  return (
    <div className="password-field">
      <label>
        {label}
        <input
          type={show ? 'text' : 'password'}
          required
          name={name}
          maxLength={passwordMax}
          autoComplete={current ? 'current-password' : 'new-password'}
        />
      </label>
      <button
        type="button"
        aria-label={(show ? 'Hide ' : 'Show ') + label.toLowerCase()}
        onClick={() => set(!show)}
      >
        {show ? <EyeOff size={19} /> : <Eye size={19} />}
      </button>
    </div>
  )
}
const subscribe = () => () => {}
export function useReady() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
}
export function Logout() {
  const ready = useReady()
  return (
    <button disabled={!ready} onClick={() => signOut({ callbackUrl: '/' })}>
      Sign out
    </button>
  )
}
export function OAuth({
  enabled,
  login,
  returnToPurchases,
}: {
  enabled: boolean
  login: boolean
  returnToPurchases: boolean
}) {
  const ready = useReady()
  return (
    <button
      type="button"
      className="google-login"
      disabled={!enabled || !ready}
      aria-describedby={!enabled ? 'google-status' : undefined}
      onClick={() =>
        signIn('google', { callbackUrl: returnToPurchases ? '/returns/purchases' : '/dashboard' })
      }
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.56c2.08-1.92 3.28-4.74 3.28-8.09Z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.56-2.76c-.99.66-2.25 1.06-3.72 1.06-2.86 0-5.29-1.93-6.16-4.53H2.17v2.84A11 11 0 0 0 12 23Z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.11a6.6 6.6 0 0 1 0-4.22V7.05H2.17a11 11 0 0 0 0 9.9l3.67-2.84Z"
        />
        <path
          fill="#EA4335"
          d="M12 5.36c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.83 6.05l3.67 2.84C6.71 7.29 9.14 5.36 12 5.36Z"
        />
      </svg>
      {login ? 'Log in with Google' : 'Continue with Google'}
    </button>
  )
}
