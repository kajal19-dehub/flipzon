import { db, demo, env, Tx } from '@/lib/db'
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto'
import { Resend } from 'resend'
const key = createHash('sha256')
  .update('mail:' + env.AUTH_SECRET)
  .digest()
function seal(body: string) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key, iv)
  return Buffer.concat([iv, c.update(body), c.final(), c.getAuthTag()]).toString('base64')
}
export function read(body: string) {
  const b = Buffer.from(body, 'base64'),
    c = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12))
  c.setAuthTag(b.subarray(-16))
  return Buffer.concat([c.update(b.subarray(12, -16)), c.final()]).toString()
}
const escape = (s: string) =>
  s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
export async function mail(
  t: Tx,
  recipient: string,
  key: string,
  subject: string,
  text: string,
  path = '/profile',
  label = 'Open Flipzon',
) {
  const body = seal(
    '<div style="background:#faf1df;color:#43291f;padding:32px;font:16px/1.6 Arial"><b>◆ flipzon</b><h2>' +
      escape(subject) +
      '</h2><p>' +
      escape(text) +
      '</p><p><a style="background:#53372a;color:white;padding:10px" href="' +
      escape(env.APP_URL + path) +
      '">' +
      label +
      '</a></p>Team Flipzon</div>',
  )
  const result = await t.mail.upsert({
    where: { key },
    // The test catalog has no seller inbox. Keep its notices out of the delivery queue.
    create: {
      key,
      recipient,
      subject,
      body,
      state: recipient === 'catalog@flipzon.invalid' ? 'local' : 'queued',
    },
    update: {},
    select: { id: true },
  })
  return result.id
}

export function emailConfigured() {
  return Boolean(process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_FROM?.trim())
}

export async function flush(ids?: string[]) {
  const api = emailConfigured() ? new Resend(process.env.RESEND_API_KEY!.trim()) : null
  if (!api && !demo) return
  for (const m of await db.mail.findMany({
    where: {
      id: ids ? { in: ids } : undefined,
      state: 'queued',
      // Signup dispatch runs immediately after commit. The database clock can be ahead
      // of the app by a few milliseconds. Only retries need a due-time check here.
      OR: [...(ids ? [{ attempts: 0 }] : []), { next: { lte: new Date() } }],
      attempts: { lt: 8 },
    },
    orderBy: { createdAt: 'asc' },
    take: 20,
  })) {
    const where = { id: m.id }
    if (
      !(
        await db.mail.updateMany({
          where: { ...where, state: 'queued', attempts: m.attempts },
          data: {
            attempts: { increment: 1 },
            next: new Date(Date.now() + 60000 * 2 ** (m.attempts + 1)),
          },
        })
      ).count
    )
      continue
    if (!api) {
      await db.mail.update({ where, data: { state: 'local' } })
      continue
    }
    try {
      const { data, error } = await api.emails.send(
        {
          from: process.env.EMAIL_FROM!.trim(),
          to: m.recipient,
          subject: m.subject,
          html: read(m.body),
        },
        { idempotencyKey: m.id },
      )
      if (error || !data?.id) {
        console.warn('Delivery deferred', m.id, error?.name ?? 'Missing message ID')
        continue
      }
      await db.mail.update({ where, data: { state: 'sent', body: '' } })
    } catch {
      console.warn('Delivery deferred', m.id)
    }
  }
}
