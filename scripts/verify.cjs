// Keep fixture orders, users and stock adjustments separate from the developer's data.
require('dotenv/config')
const { spawnSync, spawn } = require('node:child_process')
const { setTimeout: wait } = require('node:timers/promises')
const url = new URL(process.env.DATABASE_URL)
if (!['127.0.0.1', 'localhost'].includes(url.hostname))
  throw Error('Use a localhost database')
const schema = 'qa_' + Date.now()
url.searchParams.set('schema', schema)
const port = 3107
const app = 'http://localhost:' + port
Object.assign(process.env, {
  DATABASE_URL: url.href,
  DIRECT_URL: url.href,
  DEMO: 'true',
  APP_URL: app,
  NEXTAUTH_URL: app,
  TEST_URL: app,
})
for (const k of Object.keys(process.env))
  if (/^(AUTH_GOOGLE_|RAZORPAY_|OPENAI_|RESEND_|CLOUDINARY_)/.test(k)) process.env[k] = ''
function run(label, ...args) {
  console.log('\n' + label)
  const result = spawnSync(process.execPath, args, { stdio: 'inherit' })
  if (result.status !== 0) throw result.error || Error(label + ' failed')
}
async function main() {
  console.log('Using fresh local PostgreSQL schema ' + schema)
  run('Migrate', 'node_modules/prisma/build/index.js', 'migrate', 'deploy')
  run('Seed', 'node_modules/tsx/dist/cli.mjs', 'prisma/seed.ts')
  run('Lint', 'node_modules/eslint/bin/eslint.js', '.')
  run('Typecheck', 'node_modules/typescript/bin/tsc', '--noEmit')
  run('Unit and integration', 'node_modules/vitest/vitest.mjs', 'run')
  run('Worker', 'node_modules/tsx/dist/cli.mjs', 'scripts/jobs.ts')
  run('Production build', 'node_modules/next/dist/bin/next', 'build', '--webpack')
  run('Scan for configured secrets', 'scripts/check-secrets.cjs')
  const server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '-H', '127.0.0.1', '-p', String(port)],
    { stdio: 'inherit', windowsHide: true },
  )
  try {
    let ready = false
    for (let i = 0; i < 60; i++) {
      await wait(500)
      if (server.exitCode !== null) throw Error('Next server exited early')
      try {
        const r = await fetch(app + '/api/savia', { signal: AbortSignal.timeout(3000) })
        if (r.ok) {
          ready = true
          break
        }
      } catch (err) {
        if (i === 59) throw err
      }
    }
    if (!ready) throw Error('Server readiness timed out')
    run('End-to-end', 'node_modules/@playwright/test/cli.js', 'test', '--reporter=line')
    run('After browser tests', 'node_modules/tsx/dist/cli.mjs', 'scripts/jobs.ts')
    console.log('Verification passed using ' + schema)
  } finally {
    server.kill()
  }
}
main().catch((err) => {
  console.error(err.message)
  process.exitCode = 1
})
