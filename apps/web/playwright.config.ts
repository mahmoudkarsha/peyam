import { defineConfig, devices } from '@playwright/test';

/**
 * Browser E2E against a running stack (dev infra + api + worker + vite):
 *   npx playwright test   (from apps/web)
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  use: {
    baseURL: process.env.WEB_URL ?? 'http://localhost:5173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    permissions: ['notifications'],
  },
  // PW_CHANNEL=chrome uses the locally installed Chrome instead of the bundled Chromium.
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], channel: process.env.PW_CHANNEL } }],
});
