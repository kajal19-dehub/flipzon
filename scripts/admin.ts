import 'dotenv/config'
import { db, demo, ensure } from '../src/lib/db'
import { email, audit } from '../src/features/auth'
async function provision() {
  const address = email.parse(process.argv[2])
  ensure(!demo, 'Use the seeded admin in demo mode')
  await db.$transaction(async (t) => {
    const u = await t.user.findUniqueOrThrow({
      where: { email: address },
      include: { purchases: true, picks: true },
    })
    ensure(
      u.role === 'buyer' &&
        u.verified &&
        !u.disabled &&
        !u.purchases.length &&
        !u.picks.length &&
        !u.recovery,
      'Use a new, verified, unused buyer identity without alternate email',
    )
    await t.token.deleteMany({ where: { userId: u.id } })
    await t.user.update({ where: { id: u.id }, data: { role: 'admin', version: { increment: 1 } } })
    await audit(t, 'operator', 'provision admin', u.id)
  })
}
provision().finally(() => db.$disconnect())
