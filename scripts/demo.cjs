// Run the local compiled storefront and a single worker while the server is alive.
require('dotenv/config')
const { spawn } = require('node:child_process')
const url = new URL(process.env.APP_URL)
if (url.origin !== 'http://localhost:3000' ||
    !['localhost', '127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname)) {
  throw Error('Use the local Flipzon environment for this command')
}
function child(args) {
  return spawn(process.execPath, args, { stdio: 'inherit', windowsHide: true })
}
const web = child(['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', '3000'])
let job
function runJobs() {
  if (job && job.exitCode === null) return
  job = child(['node_modules/tsx/dist/cli.mjs', 'scripts/jobs.ts'])
  job.once('exit', (code) => {
    if (code) console.error('Background jobs failed. Check database and provider configuration.')
  })
}
const timer = setInterval(runJobs, 60000)
const first = setTimeout(runJobs, 4000)
web.once('exit', (code) => {
  clearInterval(timer)
  clearTimeout(first)
  process.exitCode = code ?? 0
})
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => web.kill())
