import 'dotenv/config'
import { db, ensure, env } from '../src/lib/db'
import { adjust } from '../src/features/catalog'
import { edits, openAirId, imagePath } from '../src/lib/open-air'

// Local styling collection. Prices are in rupees and can be edited in Seller Studio.
const pieces: [string, string, string, number, string, string, string][] = [
  [
    'jacket',
    'Gust Windbreaker',
    'Vermilion',
    2450,
    'jacket',
    'runner',
    'A bright red shell with a high neck, gathered cuffs and a roomy cut for layering.',
  ],
  [
    'shades',
    'Shade Sunglasses',
    'Black',
    1650,
    'shades',
    'men',
    'A sculpted black frame that wraps close to the face, with a wide temple and smoke lenses.',
  ],
  [
    'knit',
    'Drop Shoulder Knit',
    'Cobalt',
    2950,
    'knit',
    'knit-look',
    'A deep blue crewneck with dropped shoulders and a ribbed hem. Wear it loose over a long skirt.',
  ],
  [
    'cord',
    'Track Cord Jacket',
    'Rust',
    3250,
    'cord',
    'cord-look',
    'A cropped cord jacket with a pointed collar. The rust finish catches the light along each ridge.',
  ],
  [
    'skirt',
    'Bias Skirt',
    'Cocoa',
    2350,
    'skirt',
    'knit-look',
    'Soft folds and an ankle-skimming hem give this cocoa skirt room to move.',
  ],
  [
    'cap',
    'Pilot Cap',
    'Midnight',
    900,
    'cap',
    'chore-look',
    'A low-profile navy cap with a curved brim and tonal stitching.',
  ],
  [
    'leather',
    'Dusk Blouson',
    'Espresso',
    6950,
    'leather',
    'campaign',
    'A dark brown blouson with an easy shoulder and a gathered waist.',
  ],
  [
    'scarf',
    'Twine Scarf',
    'Marigold',
    1200,
    'scarf',
    'coat-look',
    'A long golden scarf with fringed edges. Wrap twice for warmth or let the ends fall free.',
  ],
  [
    'bag',
    'Arc Shoulder Bag',
    'Chilli red',
    2850,
    'bag',
    'runner',
    'A crescent silhouette with a curved strap in deep red. Sits close against your side.',
  ],
  [
    'trousers',
    'Sweep Trousers',
    'Chalk',
    1950,
    'trousers',
    'runner',
    'High-rise trousers with a generous leg and deep pleats through the front.',
  ],
  [
    'loops',
    'Loop Earrings',
    'Silver',
    1350,
    'loops',
    'women',
    'A pair of rounded silver-tone hoops with a tapered top and a polished surface.',
  ],
  [
    'coat',
    'Stone Overcoat',
    'Charcoal',
    5950,
    'coat-look',
    'fabric',
    'A long charcoal coat with wide lapels. The open front frames a knit or a bright scarf.',
  ],
  [
    'carry',
    'Fold Carryall',
    'Natural',
    1650,
    'carry',
    'knit-look',
    'A soft everyday shoulder bag with a broad strap and a roomy, unstructured shape.',
  ],
  [
    'rib',
    'Sash Rib Top',
    'Ivory',
    1250,
    'rib',
    'fabric',
    'A sleeveless rib knit with a high folded neck. A close layer to wear under a coat.',
  ],
  [
    'denim',
    'Long Line Jeans',
    'Ink',
    2150,
    'denim',
    'fabric',
    'Straight dark jeans with a clean finish and a long, easy leg.',
  ],
  [
    'flare',
    'Flare Sunglasses',
    'Tortoise',
    1750,
    'flare',
    'notes',
    'An oval frame in mottled amber and brown with softly tinted lenses.',
  ],
  [
    'satchel',
    'Tide Satchel',
    'Umber',
    3950,
    'satchel',
    'fabric',
    'A dark shoulder satchel with a structured flap and twin buckle details.',
  ],
  [
    'tee',
    'Box T-Shirt',
    'Ivory',
    850,
    'tee',
    'chore-look',
    'A short-sleeved crewneck with a square cut and a relaxed shoulder.',
  ],
  [
    'chore',
    'Bank Chore Jacket',
    'Olive',
    3100,
    'chore-look',
    'fabric',
    'A work jacket with roomy patch pockets. Wear open over a light layer on cooler days.',
  ],
]
export async function importOpenAir() {
  const url = new URL(env.DATABASE_URL)
  ensure(
    ['127.0.0.1', 'localhost'].includes(url.hostname) &&
      /^(showcase|qa_\w+)$/.test(url.searchParams.get('schema') || ''),
    'Use the local storefront or a QA schema.',
  )
  await db.$transaction(
    async (t) => {
      const store = await t.store.findFirst({
        where: { id: 'seller', status: 'approved', owner: { email: 'seller@flipzon.test' } },
      })
      ensure(store, 'Local catalog store is missing.')
      for (const [key, title, color, rupees, photo, look, description] of pieces) {
        const id = openAirId(key)
        if (await t.product.findUnique({ where: { id } })) continue
        const accessory = edits.accessories.includes(key)
        const sizes = accessory ? ['One size'] : ['S', 'M', 'L', 'XL']
        const item = await t.product.create({
          data: {
            id,
            slug: id,
            storeId: store.id,
            categoryId: accessory ? 'accessories' : 'fashion',
            title,
            description,
            brand: 'Flipzon',
            manufacturer: store.name,
            specs: color,
            subcategory: accessory ? 'Accessories' : edits.women.includes(key) ? 'Women' : 'Men',
            status: 'published',
            warranty: 'See store policy',
            returns: 'See return policy',
            shipping: 'Standard delivery',
            dimensions: sizes.join(' / '),
            weight: 'See packaging',
            tax: 'Platform rate',
            variants: {
              create: sizes.map((size) => ({
                sku: 'FZ-OA-' + key + '-' + size.replace(' ', ''),
                price: rupees * 100,
                mrp: rupees * 100,
                color,
                size,
              })),
            },
            photos: {
              create: [photo, look].map((image, position) => ({
                position,
                url: imagePath(image),
                alt: position ? 'City in Motion · ' + title : title + ' in ' + color,
                color,
              })),
            },
          },
          include: { variants: true },
        })
        for (const v of item.variants) await adjust(t, v.id, 5, 'Flipzon local catalog')
      }
    },
    { timeout: 30000 },
  )
}
