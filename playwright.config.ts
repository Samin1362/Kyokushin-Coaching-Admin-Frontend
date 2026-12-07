import { defineConfig, devices } from '@playwright/test'

/**
 * Not 5173.
 *
 * The suite runs against a PRODUCTION BUILD on its own port, so it can never
 * collide with — or be silently served by — a developer's dev server.
 */
const PORT = 4173
const BASE_URL = `http://localhost:${PORT}`

/**
 * End-to-end tests run against a built bundle in mock mode, so they never
 * depend on a developer's backend being up or on real school data.
 *
 * Built, not `npm run dev`, for two reasons found the hard way in Phase 5:
 *
 *  1. The dev server compiles each lazy page chunk the first time it is asked
 *     for — Recharts among them. With several workers those cold transforms
 *     routinely blew the 30s test timeout, and the failure looked like a
 *     missing heading while the screenshot showed a spinner in `<main>`.
 *  2. It tests what ships. The route-level code splitting, the env guard and
 *     the service-worker handling all only exist in a build; against dev they
 *     were never exercised at all.
 *
 * `.env.production` keeps `VITE_USE_MOCKS=true`, which is what makes a built
 * bundle serve the seeded school rather than reaching for a backend.
 */
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: process.env['CI'] ? 2 : 0,
  workers: process.env['CI'] ? 1 : undefined,
  reporter: process.env['CI'] ? 'github' : 'html',
  use: {
    baseURL: BASE_URL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    /*
     * The parent portal is used on a phone far more than on a desktop, so the
     * two money workflows run again under real device emulation — touch
     * events, device pixel ratio and a phone user agent, which a resized
     * desktop viewport does not give.
     *
     * Only those two. The responsive sweep sets its own five viewports and the
     * a11y scan is viewport-independent; running either here would double the
     * suite's time and test nothing new.
     */
    {
      name: 'mobile',
      use: { ...devices['Pixel 7'] },
      testMatch: /(parent-payment|admin-verification)\.spec\.ts/,
    },
  ],
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    /*
     * Never reused. A preview server left running from an earlier build would
     * serve stale code and pass tests about work that is no longer there — the
     * one failure mode worse than a slow suite.
     */
    reuseExistingServer: false,
    timeout: 180_000,
  },
})
