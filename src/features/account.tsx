import Image from 'next/image'
import { Form, Password, Logout, OAuth } from '@/components/form'
import { FlipzonLogo } from '@/components/ui'
import { passwordMin, passwordMax } from '@/lib/shared'
import { google } from '@/lib/session'
import { Actor, Input } from './auth'
import Link from 'next/link'
export function Field({
  name,
  label,
  value,
  type = 'text',
  optional = false,
}: {
  name: string
  label?: string
  value?: string
  type?: string
  optional?: boolean
}) {
  return (
    <label>
      {label || name}
      <input name={name} defaultValue={value} type={type} required={!optional} />
    </label>
  )
}
const titles: Input = {
  login: 'Welcome back',
  signup: 'Create account',
  'forgot-password': 'Reset your password',
  'forgot-email': 'Recover your sign-in',
  'reset-password': 'New password',
  'verify-email': 'Verify your email',
}
const strong = (
  <>
    <small>
      Use {passwordMin}–{passwordMax} characters with uppercase, lowercase and a number.
    </small>
    <Password />
    <Password name="confirm" label="Confirm password" />
  </>
)
export function AuthScreen({ op, q }: { op: string; q: Input }) {
  const seller = q.intent === 'seller',
    join = op === 'signup',
    login = op === 'login',
    returns = login && q.intent === 'returns',
    verify = op === 'verify-email',
    reset = op === 'reset-password'
  const intent = seller ? '?intent=seller' : q.intent === 'returns' ? '?intent=returns' : ''
  return (
    <div className="account-shell">
      <div className="auth-art">
        <Image
          unoptimized
          loading="eager"
          width={700}
          height={900}
          src={join ? '/open-air/knit-look.webp' : '/open-air/runner.webp'}
          alt=""
        />
        <span>
          City in <em>Motion</em>
        </span>
      </div>
      <section className="auth-card box narrow stack">
        <Form
          key={op}
          op={verify && !q.confirm ? 'resend' : op}
          values={{ token: q.token || '' }}
          returnToPurchases={returns}
          label={
            join
              ? 'Create account'
              : login
                ? 'Sign in'
                : verify && q.confirm
                  ? 'Verify email'
                  : reset
                    ? 'Change password'
                    : 'Send link'
          }
        >
          <div className="auth-heading">
            <FlipzonLogo />
            {seller && <span className="label">Seller studio</span>}
            <h1>{titles[op]}</h1>
            {returns && <p>Sign in with your buyer account to return a purchase.</p>}
          </div>
          {login && q.error && (
            <p role="alert">
              Sign-in couldn’t be completed. Try again or use your original sign-in method.
            </p>
          )}
          {op === 'forgot-email' && (
            <p>
              Enter your verified alternate email. After you prove ownership and reset your
              password, we’ll show a masked hint. Without an alternate, see{' '}
              <Link href="/help#Account">manual recovery</Link>.
            </p>
          )}
          {join && (
            <>
              <Field name="name" label="Full name" />
              <label>
                Account type
                <select name="role" defaultValue={seller ? 'seller' : 'buyer'}>
                  <option value="buyer">Buyer</option>
                  <option value="seller">Seller</option>
                </select>
              </label>
            </>
          )}
          {!reset && !(verify && q.confirm) && (
            <label>
              {op === 'forgot-email' ? 'Verified alternate email' : 'Email'}
              <input
                type="email"
                name="email"
                required
                autoComplete={login ? 'username' : 'email'}
              />
            </label>
          )}
          {login && (
            <>
              <Password current />
              <Link className="auth-recovery" href={'/forgot-password' + intent}>
                Forgot password?
              </Link>
            </>
          )}
          {(join || reset) && strong}
          {join && (
            <label className="row">
              <input type="checkbox" required name="consent" />I accept the{' '}
              <Link href="/help#Terms">Terms & Privacy</Link>
            </label>
          )}
        </Form>
        {!seller && (login || (join && google)) && (
          <div className="auth-provider">
            <span className="auth-divider">or</span>
            <OAuth enabled={google} login={login} returnToPurchases={returns} />
            {!google && <small id="google-status">Google sign-in is currently unavailable.</small>}
          </div>
        )}
        {op === 'forgot-password' && (
          <Link className="auth-secondary" href={'/forgot-email' + intent}>
            Forgot email?
          </Link>
        )}
        <p className="auth-switch">
          {login ? (
            <>
              Don’t have an account? <Link href={'/signup' + intent}>Create an account</Link>
            </>
          ) : (
            <>
              {join ? 'Already have an account? ' : ''}
              <Link href={'/login' + intent}>{join ? 'Sign in' : 'Back to sign in'}</Link>
            </>
          )}
        </p>
      </section>
    </div>
  )
}
export function StoreForm({ u }: { u: Actor }) {
  const s = u.store
  return (
    <section className="box stack">
      <h2>Your store · {s?.status || 'New application'}</h2>
      <p>Saving sends the store for review. Only approved stores appear publicly.</p>
      <Form op="store" label="Submit for approval">
        <Field name="name" label="Store name" value={s?.name} />
        <Field name="phone" label="Mobile number (10 digits)" value={s?.phone} />
        <Field name="address" label="Business address ending with PIN code" value={s?.address} />
        <Field
          name="identifier"
          label="Business ID if applicable"
          optional
          value={s?.identifier || ''}
        />
      </Form>
    </section>
  )
}
export function Profile({ u }: { u: Actor }) {
  return (
    <div className="stack">
      <div className="box stack">
        <h1>{u.name}</h1>
        <p>
          {u.email} · {u.role}
        </p>
        <div className="row">
          <Link href="/dashboard">Dashboard</Link>
          {u.role === 'buyer' &&
            ['orders', 'addresses', 'wishlist', 'compare', 'recent'].map((n) => (
              <Link key={n} href={'/' + n}>
                {n}
              </Link>
            ))}
          {u.role === 'buyer' && <Link href="/returns/purchases">Returns</Link>}
          <Logout />
        </div>
      </div>
      {u.password && (
        <div className="pair">
          <div className="box stack">
            <h2>Recovery email</h2>
            {u.recovery && (
              <Form op="removeRecovery" label="Remove">
                {u.recovery}
              </Form>
            )}
            <Form op="alternate" label="Send verification">
              <Field name="email" type="email" label="Alternate email" />
            </Form>
          </div>
          <div className="box stack">
            <h2>Change password</h2>
            <Form op="password" label="Update password">
              <Password name="current" label="Current password" current />
              {strong}
            </Form>
          </div>
        </div>
      )}
    </div>
  )
}
