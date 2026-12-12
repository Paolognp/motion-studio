import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120000,
  expect: { timeout: 10000 },
  workers: 1,
  retries: 0,
  use: {
    actionTimeout: 18000,
    baseURL: 'http://127.0.0.1:4231/motion-studio/',
    viewport: { width: 1512, height: 942 },
    launchOptions: {
      executablePath: process.env.CHROMIUM_PATH || undefined,
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    },
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/serve.mjs',
    url: 'http://127.0.0.1:4231/motion-studio/',
    reuseExistingServer: true,
  },
})
