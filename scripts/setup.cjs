const fs = require('fs'),
  rand = () => require('crypto').randomBytes(36).toString('hex')
const pass = rand()
fs.writeFileSync(
  '.env',
  fs
    .readFileSync('.env.example', 'utf8')
    .replace(
      'DATABASE_URL=',
      'DATABASE_URL=postgresql://flipzon:' + pass + '@127.0.0.1:55439/flipzon',
    )
    .replace('DIRECT_URL=', 'DIRECT_URL=postgresql://flipzon:' + pass + '@127.0.0.1:55439/flipzon')
    .replace('POSTGRES_PASSWORD=', 'POSTGRES_PASSWORD=' + pass)
    .replace('AUTH_SECRET=', 'AUTH_SECRET=' + rand()),
  { flag: 'wx' },
)
