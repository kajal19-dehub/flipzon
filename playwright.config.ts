import { defineConfig } from '@playwright/test'
import 'dotenv/config'
const baseURL = process.env.TEST_URL || process.env.APP_URL || 'http://localhost:3000'
if (
  process.env.DEMO !== 'true' ||
  !['127.0.0.1', 'localhost'].includes(new URL(baseURL).hostname) ||
  ['RAZORPAY_KEY_ID', 'OPENAI_API_KEY', 'RESEND_API_KEY'].some((key) => process.env[key])
)
  throw Error('Browser tests require a local demo without provider keys.')
export default defineConfig({
  outputDir: '.local/e2e-' + Date.now(),
  testDir: 'tests/e2e',
  timeout: 120000,
  workers: 1,
  use: {
    actionTimeout: 45000,
    baseURL,
    screenshot: 'only-on-failure',
    trace: process.env.TRACE === '1' ? 'retain-on-failure' : 'off',
  },
  expect: { timeout: 15000 },
})
