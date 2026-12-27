import { current } from '@/lib/session'
import { guestOwner } from '@/features/guest'
import { receipt } from '@/features/orders'
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await current(),
    { id } = await params
  const owner = u ? (u.role === 'buyer' ? u.id : null) : await guestOwner()
  const text = owner && (await receipt(owner, id))
  if (!text) return new Response(null, { status: 404 })
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition': 'attachment; filename="flipzon-' + id + '.txt"',
      'Cache-Control': 'private,no-store',
    },
  })
}
