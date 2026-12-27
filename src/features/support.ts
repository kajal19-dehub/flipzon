import { z } from 'zod'
import { db } from '@/lib/db'
import { email, limit, type Input } from './auth'

export const topics = [
  'Account access',
  'Order or delivery',
  'Return or refund',
  'Selling on Flipzon',
  'Feedback for the creator',
  'Other',
] as const
export const supportEmail = email.parse(process.env.SUPPORT_EMAIL || 'flipzon@gmail.com')
export const creator = 'Kajal Dwivedi'

export async function contact(data: Input, source: string) {
  const request = z
    .object({
      name: z.string().trim().min(2).max(80),
      email,
      topic: z.enum(topics),
      message: z.string().trim().min(10).max(2000),
    })
    .parse(data)
  await limit('contact:' + source, 10)
  await limit('contact-email:' + request.email, 5)
  const { id } = await db.supportRequest.create({ data: request, select: { id: true } })
  return {
    message:
      'Your message is in the Flipzon support inbox. Keep this reference for follow-up — ' +
      id +
      '.',
  }
}
