import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, devices } from '@playwright/test'

const localCredentials = fileURLToPath(new URL('../.env.demo-access', import.meta.url))
if (existsSync(localCredentials)) process.loadEnvFile(localCredentials)

export default defineConfig({
  testDir: './e2e',
  use: {
    ...devices['Desktop Chrome'],
    locale: 'en-GB',
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5173',
    channel: process.env.PLAYWRIGHT_CHANNEL,
    trace: 'retain-on-failure',
  },
})
