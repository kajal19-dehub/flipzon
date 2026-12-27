import { importOpenAir } from '../prisma/open-air'
import { db } from '../src/lib/db'
importOpenAir()
  .then(() => console.log('Open Air catalog ready'))
  .finally(() => db.$disconnect())
