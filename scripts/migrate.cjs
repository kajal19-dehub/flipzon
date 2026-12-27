const { execFileSync } = require('node:child_process'),
  fs = require('fs')
const run = (...args) =>
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', ...args], {
    stdio: ['ignore', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
const path = 'prisma/migrations/202612210001_initial'
console.log(run('format'), run('generate'))
fs.mkdirSync(path, { recursive: true })
const sql = run(
  'migrate',
  'diff',
  '--from-empty',
  '--to-schema-datamodel',
  'prisma/schema.prisma',
  '--script',
)
fs.writeFileSync(
  path + '/migration.sql',
  sql +
    `
ALTER TABLE "Variant" ADD CHECK ("stock">=0 AND "price">0 AND "mrp">="price");
ALTER TABLE "Pick" ADD CHECK ("qty" BETWEEN 1 AND 20);
ALTER TABLE "Line" ADD CHECK ("qty">0 AND "price">0);
ALTER TABLE "User" ADD CHECK ("role" IN ('buyer','seller','admin'));
ALTER TABLE "Review" ADD CHECK ("stars" BETWEEN 1 AND 5);
`,
  { flag: 'wx' },
)
console.log(run('migrate', 'deploy'))
