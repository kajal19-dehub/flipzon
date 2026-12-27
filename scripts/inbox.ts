import 'dotenv/config'
import { db, demo, ensure } from '../src/lib/db'
import { read } from '../src/features/mail'
async function inbox() {
  ensure(demo && !process.env.RESEND_API_KEY)
  const recipient = process.argv[2]
  ensure(recipient)
  for (const m of await db.mail.findMany({
    where: { recipient, state: { in: ['queued', 'local'] } },
    take: 6,
    orderBy: { createdAt: 'desc' },
  }))
    console.log(m.subject, read(m.body).match(/href="([^"]+)/)?.[1])
}
inbox().finally(() => db.$disconnect())
