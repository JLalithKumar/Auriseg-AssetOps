import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './e2e',
  workers: 1,
  timeout: 60000,
  use: {
    viewport: process.env.MOBILE_TEST ? { width: 360, height: 780 } : { width: 1366, height: 920 },
    baseURL: 'http://127.0.0.1:' + Number(process.env.ASSETOPS_TEST_PORT || 5173),
    channel: process.env.PW_CHANNEL || 'chrome',
  },
})
