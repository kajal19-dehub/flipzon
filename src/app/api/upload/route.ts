import { current } from '@/lib/session'
import { db, env } from '@/lib/db'
import { limit } from '@/features/auth'
import { v2 as cloud } from 'cloudinary'
import sharp from 'sharp'
import { randomUUID } from 'crypto'
export async function POST(req: Request) {
  const u = await current()
  if (req.headers.get('origin') !== env.APP_URL || u?.role !== 'seller' || !u.store)
    return new Response(null, { status: 403 })
  const {
    CLOUDINARY_CLOUD_NAME: cloud_name,
    CLOUDINARY_API_KEY: api_key,
    CLOUDINARY_API_SECRET: api_secret,
  } = process.env
  if (!cloud_name || !api_key || !api_secret)
    return new Response('Cloudinary setup required', { status: 503 })
  const max = 5 * 1024 * 1024
  if (!Number(req.headers.get('content-length')) || Number(req.headers.get('content-length')) > max)
    return new Response('Max 5 MB', { status: 413 })
  try {
    await limit('upload:' + u.id, 40)
    const bytes = Buffer.from(await req.arrayBuffer())
    const img = sharp(bytes, { limitInputPixels: 24000000 })
    const meta = await img.metadata()
    if (
      bytes.length > max ||
      !['jpeg', 'png', 'webp'].includes(meta.format) ||
      req.headers.get('content-type') !== 'image/' + meta.format
    )
      return new Response('Invalid format', { status: 400 })
    const clean = await img
      .rotate()
      .resize(1600, 1600, { fit: 'inside', withoutEnlargement: true })
      .webp()
      .toBuffer()
    const storeId = u.store.id
    const result = await cloud.uploader.upload(
      'data:image/webp;base64,' + clean.toString('base64'),
      {
        cloud_name,
        api_key,
        api_secret,
        resource_type: 'image',
        public_id: 'flipzon/' + storeId + '/' + randomUUID(),
        overwrite: false,
      },
    )
    const url = result.secure_url.replace('/upload/', '/upload/f_auto,q_auto/')
    await db.asset.create({ data: { url, storeId } })
    return Response.json({ url })
  } catch {
    return new Response('Check image and upload settings, then retry.', { status: 400 })
  }
}
