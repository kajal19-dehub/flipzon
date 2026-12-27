import { hash, verify } from '@node-rs/argon2'
import { randomBytes, createHash } from 'crypto'
import { db, Tx, ensure } from '@/lib/db'
import { passwordMin, passwordMax } from '@/lib/shared'
import { emailConfigured, mail } from './mail'
import { z } from 'zod'
import type { User, Store } from '@prisma/client'
export type Actor = User & { store: Store | null }
export type Input = Record<string, string>
export function allow(u: Actor | null, role?: string): asserts u is Actor {
  ensure(u && u.verified && !u.disabled && (!role || u.role === role))
}
export function storeOf(u: Actor | null) {
  allow(u, 'seller')
  ensure(u.store, 'Complete store setup first')
  return u.store
}
export const digest = (s: string) => createHash('sha256').update(s).digest('hex')
export const email = z.string().trim().toLowerCase().pipe(z.email().max(254))
const newPassword = z.object({
  password: z
    .string('Enter a password')
    .min(passwordMin, 'Password too small')
    .max(passwordMax, 'Password too long')
    .refine(
      (value) => /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value),
      'Use uppercase and lowercase letters and a number',
    ),
})
export const secure = (s: string) => hash(s, { memoryCost: 19456, timeCost: 2, parallelism: 1 })
export async function limit(name: string, max = 10) {
  const key = digest(name + Math.floor(Date.now() / 600000))
  const r = await db.rate.upsert({
    where: { key },
    create: { key, hits: 1, expires: new Date(Date.now() + 1200000) },
    update: { hits: { increment: 1 } },
  })
  ensure(r.hits <= max, 'Please try again in ten minutes.')
}
export async function audit(t: Tx, actor: string, action: string, resource: string) {
  await t.audit.create({ data: { actor, action, resource } })
}
async function issue(t: Tx, u: User, purpose: string, value?: string) {
  const raw = randomBytes(32).toString('hex')
  await t.token.deleteMany({ where: { userId: u.id, purpose } })
  const token = await t.token.create({
    data: {
      userId: u.id,
      purpose,
      value,
      digest: digest(raw),
      expires: new Date(Date.now() + 1800000),
    },
  })
  const reset = purpose === 'reset'
  return mail(
    t,
    value || u.email,
    token.id,
    reset ? 'Reset your password' : 'Verify your email',
    'This single-use link expires in 30 minutes. Ignore it if you did not request it.',
    (reset ? '/reset-password' : '/verify-email') + '?confirm=1#token=' + raw,
    reset ? 'Reset password' : 'Verify email',
  )
}
export async function welcome(t: Tx, u: User) {
  const s = u.role === 'seller'
  return mail(
    t,
    u.email,
    'welcome:' + u.id,
    s ? 'Welcome to Flipzon Seller!' : 'Welcome to Flipzon!',
    'Hello ' +
      u.name.split(' ')[0] +
      (s
        ? ', set up your store, list products and manage your business from Seller Studio.'
        : ', welcome to Flipzon. Discover new finds and shop smarter with Savia. Happy shopping!'),
    s ? '/seller/dashboard' : '/dashboard',
    s ? 'Set up your store' : 'Start shopping',
  )
}
function emailNotice(signup: boolean) {
  if (!emailConfigured())
    return 'Email delivery is temporarily unavailable. Please request a new link later.'
  return signup
    ? 'Check your inbox for a welcome email and a separate verification link. Open the link to finish signing up.'
    : 'Check your inbox and spam folder for the next steps.'
}

export async function authCommand(
  op: string,
  d: Input,
  u: Actor | null,
  schedule?: (ids: string[]) => void,
) {
  if (['signup', 'forgot-password', 'forgot-email', 'resend', 'alternate'].includes(op)) {
    const address = email.parse(d.email)
    await limit('email:' + address, 6)
    if (op === 'signup') {
      const { name, role, password } = newPassword
        .extend({
          name: z.string().trim().min(2).max(70),
          role: z.enum(['buyer', 'seller']),
          consent: z.literal('on'),
        })
        .parse(d)
      ensure(password === d.confirm, 'Passwords do not match.')
      const encrypted = await secure(password)
      const ids = await db.$transaction(async (t) => {
        if (
          !(
            await t.user.createMany({
              data: [{ name, email: address, role, password: encrypted }],
              skipDuplicates: true,
            })
          ).count
        )
          return []
        const user = await t.user.findUniqueOrThrow({ where: { email: address } })
        const greeting = await welcome(t, user)
        const verification = await issue(t, user, 'verify')
        await audit(t, user.id, 'signup', user.id)
        return [greeting, verification]
      })
      if (ids.length) schedule?.(ids)
    } else if (op === 'alternate') {
      allow(u)
      ensure(address !== u.email, 'Choose a different email.')
      await db.$transaction((t) => issue(t, u, 'alternate', address))
    } else {
      const recovery = op === 'forgot-email'
      const user = await db.user.findUnique({
        where: recovery ? { recovery: address } : { email: address },
      })
      if (user && !user.disabled && op === 'resend' && !user.verified) {
        const ids = await db.$transaction(async (t) => {
          const verification = await issue(t, user, 'verify')
          // Only recover the unsent greeting for this account, never old verification links.
          if (emailConfigured()) {
            const recovered = await t.mail.updateManyAndReturn({
              where: { key: 'welcome:' + user.id, recipient: user.email, state: 'local' },
              data: { state: 'queued', next: new Date(), attempts: 0 },
              select: { id: true },
            })
            return [...recovered.map((m) => m.id), verification]
          }
          return [verification]
        })
        schedule?.(ids)
      } else if (user?.verified && !user.disabled && op !== 'resend' && user.password)
        await db.$transaction((t) => issue(t, user, 'reset', recovery ? address : undefined))
    }
    // Keep the public response identical for new and previously registered addresses.
    return { message: emailNotice(op === 'signup') }
  }
  if (op === 'verify-email' || op === 'reset-password' || op === 'password') {
    const changing = op !== 'verify-email'
    if (changing) {
      newPassword.parse(d)
      ensure(d.password === d.confirm, 'Passwords do not match.')
    }
    const password = changing ? await secure(d.password) : undefined
    return db.$transaction(async (t) => {
      let user: User,
        purpose = op,
        value: string | null = null
      if (op === 'password') {
        allow(u)
        ensure(u.password && (await verify(u.password, d.current)), 'Check your current password.')
        user = u
      } else {
        const token = await t.token.findUnique({
          where: { digest: digest(d.token || '') },
          include: { user: true },
        })
        ensure(
          token &&
            token.expires > new Date() &&
            (changing
              ? token.purpose === 'reset'
              : ['alternate', 'verify'].includes(token.purpose)),
          'This link is invalid or expired.',
        )
        ensure((await t.token.deleteMany({ where: { id: token.id } })).count)
        user = token.user
        purpose = token.purpose
        value = token.value
        if (changing && value) ensure(user.recovery === value)
      }
      if (changing) {
        await t.user.update({
          where: { id: user.id, version: user.version },
          data: { password, version: { increment: 1 } },
        })
        await t.token.deleteMany({ where: { userId: user.id } })
        await mail(
          t,
          user.email,
          'change:' + user.id + ':' + user.version,
          'Password changed',
          'Contact support immediately if this was unexpected.',
        )
      } else
        await t.user.update({
          where: { id: user.id },
          data: purpose === 'alternate' ? { recovery: value } : { verified: true },
        })
      await audit(t, user.id, purpose, user.id)
      return {
        message: changing
          ? 'Password updated. Sign in again' +
            (value ? ' with ' + user.email[0] + '•••@' + user.email.split('@')[1] : '') +
            '.'
          : 'Email verified. You can sign in.',
      }
    })
  }
  if (op === 'removeRecovery') {
    allow(u)
    await db.$transaction(async (t) => {
      await t.token.deleteMany({
        where: {
          userId: u.id,
          OR: [{ purpose: 'alternate' }, { purpose: 'reset', value: { not: null } }],
        },
      })
      await t.user.update({ where: { id: u.id }, data: { recovery: null } })
    })
    return { message: 'Recovery removed.' }
  }
  if (op === 'store') {
    allow(u, 'seller')
    const data = z
      .object({
        name: z.string().trim().min(3).max(60),
        phone: z.string().regex(/^[6-9]\d{9}$/),
        address: z
          .string()
          .min(8)
          .max(300)
          .regex(/[1-9]\d{5}$/),
        identifier: z.string().max(50),
      })
      .parse(d)
    await db.store.upsert({
      where: { ownerId: u.id },
      create: { ...data, ownerId: u.id },
      update: { ...data, status: 'pending' },
    })
    return { go: '/seller/dashboard' }
  }
  if (op === 'newsletter') {
    await db.subscriber.createMany({
      data: [{ email: email.parse(d.email) }],
      skipDuplicates: true,
    })
    return { message: 'Subscription saved.' }
  }
  ensure(false, 'Unknown action')
}
const dummy = secure(randomBytes(20).toString('hex'))
export async function login(
  address: string,
  password: string,
  device: string,
  allowPending = false,
) {
  const id = email.safeParse(address)
  if (!id.success || !password || password.length > passwordMax) return null
  await limit('login:' + id.data)
  const user = await db.user.findUnique({ where: { email: id.data } })
  const match = await verify(user?.password || (await dummy), password)
  if (!match || !user?.password || user.disabled) return null
  if (!user.verified) return allowPending && ['buyer', 'seller'].includes(user.role) ? user : null
  const fingerprint = digest(device)
  if (user.device !== fingerprint)
    await db.$transaction(async (t) => {
      await t.user.update({ where: { id: user.id }, data: { device: fingerprint } })
      await mail(
        t,
        user.email,
        'login:' + randomBytes(16).toString('hex'),
        'New sign-in',
        'We noticed a sign-in from a different browser. Change your password if this was unexpected.',
      )
      await audit(t, user.id, 'login', user.id)
    })
  return user
}
