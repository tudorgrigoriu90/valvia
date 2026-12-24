import { defineConfig, devices } from '@playwright/test';

if (process.env.GITHUB_ACTIONS === 'true') throw new Error('Private review must never run in public CI');
const PORT = '4323';
const BASE = process.env.VALVIA_BASE ?? '/valvia/';

/** Local-only tests; the private build must already exist and is never published. */
export default defineConfig({
  testDir: 'tests/private-review',
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}${BASE}`, trace: 'off' },
  projects: [
    { name: 'mobile-320', use: { ...devices['Pixel 5'], viewport: { width: 320, height: 780 } } },
    {
      name: 'mobile-390',
      use: { ...devices['iPhone 13'], defaultBrowserType: 'webkit', viewport: { width: 390, height: 844 } },
    },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'node --import tsx tests/e2e/static-server.ts',
    url: `http://127.0.0.1:${PORT}${BASE}`,
    reuseExistingServer: false,
    env: { VALVIA_BASE: BASE, PORT, VALVIA_PRIVATE_REVIEW_SERVER: '1' },
  },
});
