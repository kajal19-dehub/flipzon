import { webhook } from '@/features/payments'
import { Problem } from '@/lib/db'
export async function POST(req: Request) {
  try {
    await webhook(
      Buffer.from(await req.arrayBuffer()),
      req.headers.get('x-razorpay-signature') || '',
      req.headers.get('x-razorpay-event-id') || '',
    )
    return Response.json({ received: true })
  } catch (e) {
    return new Response(null, {
      status: e instanceof Problem && e.message === 'Invalid signature' ? 400 : 503,
    })
  }
}
