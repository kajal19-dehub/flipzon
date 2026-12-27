import 'dotenv/config'
import { sweep } from '../src/features/payments'
import { flush } from '../src/features/mail'
import { db } from '../src/lib/db'
async function jobs() {
  await sweep()
  await flush()
  await db.rate.deleteMany({ where: { expires: { lt: new Date() } } })
  await db.token.deleteMany({ where: { expires: { lt: new Date() } } })
}
jobs().finally(() => db.$disconnect())
