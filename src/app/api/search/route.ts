import { db } from '@/lib/db'
import { filters } from '@/features/catalog'
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get('q') || ''
  return Response.json(
    q
      ? await db.product.findMany({
          where: filters({ q }),
          take: 6,
          select: { title: true, slug: true },
        })
      : [],
  )
}
