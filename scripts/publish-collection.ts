import 'dotenv/config'
import { db, ensure } from '../src/lib/db'
import { insertCollection } from '../prisma/open-air'
import { paymentMode } from '../src/features/payments'

// Explicit opt-in only. This is separate from migration, startup and the local QA seed.
async function publish() {
  ensure(
    process.argv[2] === '--publish-for-testing' && paymentMode() === 'test',
    'Requires explicit test publication and Razorpay test credentials.',
  )
  return db.$transaction(
    async (t) => {
      const id = 'flipzon-collection'
      const existing = await t.store.findUnique({ where: { id }, include: { owner: true } })
      if (existing) {
        ensure(
          existing.owner.email === 'catalog@flipzon.invalid' && existing.status === 'approved',
          'Store has been reassigned',
        )
        return insertCollection(t, existing)
      }
      ensure(!(await t.store.count()) && !(await t.product.count()), 'Expected an empty catalog')
      await t.policy.upsert({ where: { id: 'main' }, create: { id: 'main' }, update: {} })
      for (const name of ['Fashion', 'Accessories']) {
        const category = await t.category.upsert({
          where: { id: name.toLowerCase() },
          create: { id: name.toLowerCase(), name },
          update: {},
        })
        ensure(category.active && category.name === name, 'Review existing category')
      }
      // Required relational owner, no login, password, social identity or deliverable address.
      const store = await t.store.create({
        data: {
          id,
          name: 'Flipzon',
          status: 'approved',
          address: '',
          phone: '',
          owner: {
            create: { name: 'Flipzon catalog', role: 'seller', email: 'catalog@flipzon.invalid' },
          },
        },
      })
      return insertCollection(t, store)
    },
    { timeout: 60000 },
  )
}
publish()
  .then((count) => console.log('New collection listings', count))
  .catch((e) => {
    console.error('Publication stopped', e.code || e.name)
    process.exitCode = 1
  })
  .finally(() => db.$disconnect())
