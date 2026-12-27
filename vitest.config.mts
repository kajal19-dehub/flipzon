import { defineConfig } from 'vitest/config'
import { resolve } from 'node:path'
import 'dotenv/config'
if (
  process.env.DEMO !== 'true' ||
  !['127.0.0.1', 'localhost'].includes(new URL(process.env.DATABASE_URL!).hostname) ||
  ['RAZORPAY_KEY_ID', 'OPENAI_API_KEY', 'RESEND_API_KEY'].some((key) => process.env[key])
)
  throw Error('Tests require an isolated local demo without provider keys.')
export default defineConfig({
  resolve: { alias: { '@': resolve('src') } },
  test: { include: ['tests/**/*.test.ts'], fileParallelism: false, testTimeout: 20000 },
})
