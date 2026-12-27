// Product keys keep the editorial ordering independent of price or inventory updates.
export const edits = {
  women: [
    'jacket',
    'bag',
    'trousers',
    'loops',
    'knit',
    'coat',
    'carry',
    'rib',
    'skirt',
    'denim',
    'flare',
    'scarf',
  ],
  men: ['shades', 'leather', 'tee', 'denim', 'chore', 'knit', 'cord', 'cap', 'scarf', 'satchel'],
  accessories: ['bag', 'flare', 'loops', 'satchel', 'shades', 'cap', 'scarf', 'carry'],
}
export const arrivals = ['jacket', 'shades', 'knit', 'cord', 'skirt', 'cap', 'leather', 'scarf']
export const studio = ['knit', 'chore', 'coat', 'cord']
export const collection = [
  ...new Set([...arrivals, ...edits.women, ...edits.men, ...edits.accessories]),
]
export const openAirId = (key: string) => 'open-air-' + key
// Existing catalog rows retain their original URLs and captions across campaign changes.
export function photoCaption(photo: { url: string; alt: string }) {
  if (!photo.url.startsWith('/open-air/')) return photo.alt
  return photo.alt.replace(/^Open Air collection · /, 'City in Motion · ')
}
export const imagePath = (key: string) => '/open-air/' + key + '.webp'
