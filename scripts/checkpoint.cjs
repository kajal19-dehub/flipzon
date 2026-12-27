const fs = require('node:fs')
const [n, ...words] = process.argv.slice(2)
if (!words.length || !/^([1-9]|1[012])$/.test(n)) throw Error('Need phase and evidence')
const plan = 'IMPLEMENTATION_PLAN.md'
fs.writeFileSync(
  plan,
  fs.readFileSync(plan, 'utf8').replace('- [ ] ' + n + ' ', '- [x] ' + n + ' '),
)
fs.appendFileSync('PROGRESS.md', '\n' + n + '. ' + words.join(' ') + '\n')
