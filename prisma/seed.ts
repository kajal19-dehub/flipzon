import 'dotenv/config'
import { db, demo, ensure, env } from '../src/lib/db'
import { secure } from '../src/features/auth'
import { importOpenAir } from './open-air'
import { categories } from '../src/lib/shared'
const titles =
  `Cloud Wireless Headphones|Orbit Mini Earbuds|Dune Bluetooth Speaker|Sky Instant Camera|Sienna Record Player
Lilac One 5G|Noir Edge Phone|Citrus Pro Phone|Sage Mini 5G|Pearl Max 5G
Airbook 14 Laptop|Slate Pro 16 Laptop|Ocean Lite Laptop|Rosebook 13 Laptop|Coast Studio Laptop
Caramel Satchel|Marigold Midi Dress|Moss Sweatshirt|Classic Indigo Jeans|Linen Camp Shirt
Sand Canvas Sneakers|Cloud Court Trainers|Chestnut Loafers|Petal Running Shoes|Midnight Boots
Cove Bouclé Chair|Halo Table Lamp|Monstera Planter|Dapple Stoneware Vase|Speckled Coffee Mug
Citrus Glow Serum|Rose Satin Lipstick|Cloud Face Cream|Neroli Eau de Parfum|Soft Brush Set
Roasted Arabica Beans|Wildflower Honey|Whole Almonds|Fresh Nagpur Oranges|Country Sourdough
League Basketball|Sage Yoga Mat|Ocean Dumbbell Pair|Ace Tennis Racket|Insulated Steel Bottle
Weekend Leather Watch|Amber Sunglasses|Trail Canvas Backpack|Classic Hoop Earrings|Peach Cotton Cap`.split(
    /[|\n]/,
  )
const prices = [
  3499, 1299, 1899, 5499, 7999, 18999, 21999, 34999, 16499, 42999, 54999, 86999, 43999, 52999,
  73499, 2499, 1799, 1099, 1999, 1599, 999, 2199, 2899, 1899, 3699, 18499, 1599, 899, 1199, 399,
  799, 449, 549, 1499, 899, 549, 299, 399, 149, 179, 899, 1199, 1099, 2499, 599, 2499, 999, 1699,
  649, 499,
]
async function seed() {
  ensure(
    process.env.NODE_ENV !== 'production' &&
      ['localhost', '127.0.0.1'].includes(new URL(env.DATABASE_URL).hostname),
    'Only run seed on a local development database.',
  )
  await db.policy.upsert({ where: { id: 'main' }, create: { id: 'main' }, update: {} })
  for (const name of categories)
    await db.category.upsert({
      where: { name },
      create: { id: name.toLowerCase(), name },
      update: {},
    })
  if (!demo) return
  const password = await secure('Flipzon!Demo42')
  for (const id of ['buyer', 'seller', 'studio', 'admin']) {
    const role = id === 'studio' ? 'seller' : id
    await db.user.upsert({
      where: { id },
      create: {
        id,
        role,
        name: id === 'buyer' ? 'Mira' : id,
        email: id + '@flipzon.test',
        password,
        verified: true,
      },
      update: {},
    })
    if (role === 'seller')
      await db.store.upsert({
        where: { id },
        create: {
          id,
          ownerId: id,
          name: id === 'seller' ? 'Cedar House' : 'Kindred Studio',
          address: 'Jaipur, Rajasthan 302001',
          phone: '9876543210',
          status: 'approved',
        },
        update: {},
      })
  }
  await db.address.upsert({
    where: { id: 'sample' },
    create: {
      id: 'sample',
      userId: 'buyer',
      name: 'Mira',
      street: '17 Garden Lane',
      city: 'Pune',
      state: 'Maharashtra',
      phone: '9876543210',
      pin: '411001',
    },
    update: {},
  })
  await db.coupon.upsert({
    where: { code: 'COZY10' },
    create: { code: 'COZY10', percent: 10, minimum: 50000, expires: new Date('2035-01-01') },
    update: {},
  })
  for (const [i, title] of titles.entries()) {
    const cat = Math.floor(i / 5),
      storeId = i % 2 ? 'studio' : 'seller',
      brand = [
        'Hushwave',
        'Aster',
        'Lumina',
        'Ember',
        'Wayfarer',
        'Clay & Oak',
        'Zest',
        'Hillside',
        'Stride',
        'Sunday',
      ][cat]
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      price = prices[i] * 100
    const sizes =
      cat === 4 ? ['UK 7', 'UK 8', 'UK 9'] : cat === 3 && i !== 15 ? ['S', 'M', 'L'] : ['Standard']
    const hero = [0, 15, 25, 30].indexOf(i)
    await db.product.upsert({
      where: { slug },
      update: {},
      create: {
        id: 'p' + i,
        slug,
        title,
        storeId,
        brand,
        manufacturer: brand + ' Works',
        categoryId: categories[cat].toLowerCase(),
        description:
          title +
          ' by ' +
          brand +
          '. ' +
          [
            'Made for relaxed listening and creative afternoons.',
            'Bright display and all-day connectivity.',
            'Portable design for work and study.',
            'Light textures in easy everyday silhouettes.',
            'Cushioned steps from morning to evening.',
            'Soft curves bring warmth to a cosy corner.',
            'A little luxury for your morning routine.',
            'A kitchen staple for slow weekends.',
            'Training gear for your daily routine.',
            'An easy finishing touch for everyday outfits.',
          ][cat],
        specs:
          [
            'Wireless audio · 40 mm drivers',
            'Bluetooth 5.3',
            'USB-C · 12 W',
            '60 mm lens',
            'Two speeds',
          ][i] ||
          [
            '',
            '128 GB · Dual SIM',
            '16 GB RAM · 512 GB SSD',
            'Woven finish',
            'Rubber sole',
            'Indoor use',
            'Retail pack',
            'Single pack',
            'Recreational',
            'Everyday collection',
          ][cat],
        subcategory: title.split(' ').at(-1)!,
        warranty: cat < 3 ? '12 months' : 'No warranty',
        returns: 'See store policy',
        shipping: 'Standard shipping',
        dimensions: 'Retail box',
        weight: 'See packaging',
        tax: 'Platform rate',
        cost: prices[i] * 60,
        status: 'published',
        rating: i < 5 ? 50 : 0,
        variants: {
          create: sizes.map((size, j) => ({
            id: 'v' + i + '-' + j,
            sku: 'FZ-' + i + '-' + j,
            size,
            color: ['Ivory', 'Black', 'Tan', 'Sky', 'Blush'][i] || 'Original',
            price,
            mrp: price + Math.round(price / 400) * 100,
            stock: i === 2 ? 2 : 22,
          })),
        },
        photos: {
          create: [
            '/' + i + '.webp',
            hero >= 0 ? '/hero' + hero + '.webp' : '/detail' + i + '.webp',
          ].map((url, position) => ({
            url,
            position,
            alt: title + (position ? ' · Detail' : ''),
            color: '',
          })),
        },
      },
    })
    if (i < 5) {
      const id = 'sample' + i,
        fee = price / 20
      await db.purchase.upsert({
        where: { id },
        update: {},
        create: {
          id,
          attempt: id,
          userId: 'buyer',
          destination: 'Sample delivery · Pune',
          total: price,
          status: 'demo',
          expires: new Date(),
          parcels: {
            create: {
              id,
              storeId,
              status: 'delivered',
              delivered: new Date(),
              amount: price,
              fee,
              lines: {
                create: { title, variantId: 'v' + i + '-0', sku: 'FZ-' + i + '-0', price, qty: 1 },
              },
              events: { create: { status: 'delivered' } },
              ledgers: { create: { kind: 'sale', gross: price, deduction: fee } },
            },
          },
        },
      })
      await db.review.upsert({
        where: { userId_productId: { userId: 'buyer', productId: 'p' + i } },
        update: {},
        create: {
          userId: 'buyer',
          productId: 'p' + i,
          stars: 5,
          body: 'Sample review · I like the finish.',
        },
      })
    }
  }
  if (new URL(env.DATABASE_URL).searchParams.get('schema')?.startsWith('qa_')) await importOpenAir()
  console.log('Test catalog', await db.product.count())
}
seed().finally(() => db.$disconnect())
