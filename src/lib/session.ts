import { getServerSession, type NextAuthOptions } from 'next-auth'
import Credentials from 'next-auth/providers/credentials'
import Google from 'next-auth/providers/google'
import { encode, decode } from 'next-auth/jwt'
import { randomUUID } from 'node:crypto'
import { cache } from 'react'
import { db, env } from './db'
import { email, login, welcome, limit } from '@/features/auth'
// A registration receipt carries only submitted display details. It never grants a user ID or account access.
const receiptKey = { secret: env.AUTH_SECRET, salt: 'flipzon-signup-preview' }
export function registrationReceipt(name: string, role: string) {
  return encode({ ...receiptKey, maxAge: 120, token: { name: name.trim(), role } })
}
function limited(name: string, role: string) {
  return { id: randomUUID(), name, pendingRole: role }
}
export const google = !!(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET)
export const options: NextAuthOptions = {
  secret: env.AUTH_SECRET,
  session: { strategy: 'jwt', maxAge: 604800 },
  pages: { signIn: '/login', error: '/login' },
  providers: [
    Credentials({
      credentials: { email: {}, password: {}, registration: {} },
      async authorize(d, r) {
        await limit('browser:' + String(r.headers?.['x-real-ip'] || 'local'), 100)
        if (d?.registration) {
          const receipt = await decode({ ...receiptKey, token: d.registration }).catch(() => null)
          if (!receipt?.name || (receipt.role !== 'seller' && receipt.role !== 'buyer')) return null
          return limited(receipt.name, receipt.role)
        }
        const u = d && (await login(d.email, d.password, String(r.headers?.['user-agent']), true))
        if (u && !u.verified) return limited(u.name, u.role)
        return u ? { id: u.id, name: u.name, email: u.email, version: u.version } : null
      },
    }),
    ...(google
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID!,
            clientSecret: process.env.AUTH_GOOGLE_SECRET!,
          }),
        ]
      : []),
  ],
  callbacks: {
    async signIn({ account, user, profile }) {
      if (account?.provider !== 'google') return true
      if (!profile || !('email_verified' in profile) || profile.email_verified !== true)
        return false
      const address = email.parse(user.email)
      const u = await db.$transaction(async (t) => {
        const found = await t.user.findUnique({ where: { email: address } })
        if (found) return found
        const created = await t.user.create({
          data: {
            email: address,
            role: 'buyer',
            verified: true,
            name: user.name || 'Shopper',
            google: account.providerAccountId,
          },
        })
        await welcome(t, created)
        return created
      })
      if (u.disabled || u.google !== account.providerAccountId) return false
      Object.assign(user, { id: u.id, version: u.version })
      return true
    },
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id
        token.version = Reflect.get(user, 'version')
        token.pendingRole = Reflect.get(user, 'pendingRole')
      }
      return token
    },
    async session({ session, token }) {
      if (token.pendingRole)
        return { ...session, user: { name: token.name, pendingRole: token.pendingRole } }
      return { ...session, user: { ...session.user, id: token.sub, version: token.version } }
    },
  },
}
const session = cache(() => getServerSession(options))
export async function pendingAccount() {
  const s = await session()
  const item = s?.user as { name?: string; pendingRole?: string } | undefined
  if (!item?.name || (item.pendingRole !== 'buyer' && item.pendingRole !== 'seller')) return null
  return { name: item.name, role: item.pendingRole }
}
export async function current() {
  const s = await session()
  const item = s?.user as { id?: string; version?: number } | undefined
  if (!item?.id || typeof item.version !== 'number') return null
  return db.user.findFirst({
    where: { id: item.id, version: item.version, disabled: false, verified: true },
    include: { store: true },
  })
}
