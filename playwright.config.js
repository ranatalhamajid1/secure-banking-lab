// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * Starts the site itself: the real API on an in-memory database, and Vite.
 * Nothing to install first except the npm packages and a browser.
 */
module.exports = defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['html', { outputFolder: 'playwright-report', open: 'never' }], ['list']],
  timeout: 30000,
  expect: { timeout: 10000 },

  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    actionTimeout: 10000,
  },

  webServer: [
    { command: 'npm run dev:memory --prefix server', url: 'http://127.0.0.1:5000/health', reuseExistingServer: !process.env.CI },
    { command: 'npm run dev --prefix client', url: 'http://localhost:5173', reuseExistingServer: !process.env.CI },
  ],

  projects: [
    { name: 'Desktop', testIgnore: /rate-limit/, use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'Phone', testIgnore: /rate-limit|security/, use: { ...devices['Pixel 7'] } },
    // Last on purpose: it uses up the login attempts for this address
    { name: 'Rate-limit', testMatch: /rate-limit/, use: { ...devices['Desktop Chrome'] } },
  ],
});
