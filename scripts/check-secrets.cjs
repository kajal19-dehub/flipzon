// Check application files and public chunks without printing matches.
const fs = require('node:fs'),
  path = require('node:path')
const env = require('dotenv').parse(fs.readFileSync('.env'))
const secrets = Object.entries(env)
  .filter(([k, v]) => v && v.length > 10 && /SECRET|PASSWORD|_API_KEY|DATABASE_URL/.test(k))
  .map(([, v]) => v)
let count = 0
function scan(file) {
  if (fs.statSync(file).isDirectory()) {
    for (const child of fs.readdirSync(file)) scan(path.join(file, child))
    return
  }
  if (!/\.(?:[cm]?[jt]sx?|sql|json|prisma|css|md)$/.test(file)) return
  const data = fs.readFileSync(file, 'utf8')
  if (
    secrets.some((s) => data.includes(s)) ||
    /\b(?:sk-proj-|rzp_live_|re_)[A-Za-z0-9_-]{26,}/.test(data)
  )
    throw new Error('Potential credential in ' + file)
  count++
}
for (const root of [
  'src',
  'tests',
  'prisma',
  'scripts',
  '.next/static',
  'README.md',
  'package.json',
  'package-lock.json',
])
  if (fs.existsSync(root)) scan(root)
console.log(count + ' files checked, no matching credentials')
