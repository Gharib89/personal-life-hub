import { defineConfig, devices } from '@playwright/test';

// The web E2E runs against the local stack: Supabase and PowerSync already up
// (`pnpm db:start`, `pnpm sync:start`), the backend and the web app started here.
// The backend Clock and the browser clock are frozen at the same instant, a
// Cairo morning, 09:00 (spec #33: time is never read from the host in a test).
export const FIXED_AT = '2026-12-03T07:00:00.000Z';
export const BACKEND_URL = 'http://127.0.0.1:8787';
export const SUPABASE_URL = 'http://127.0.0.1:54321';
// The local stack's publishable key, the same one the app falls back to in development.
export const SUPABASE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

export default defineConfig({
  testDir: '.',
  // Both resolve against this folder, where .gitignore and the CI artifact expect them.
  outputDir: 'test-results',
  forbidOnly: !!process.env.CI,
  // Three at once, the load the suite ran at before the phone projects tripled its tests: more parallel load
  // exposes a race in the Tasks spec, a dropped tap on a view tab or list chip (#160).
  workers: 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]]
    : 'list',
  use: {
    baseURL: 'http://localhost:8081',
    timezoneId: 'Africa/Cairo',
    trace: 'retain-on-failure',
  },
  // The phone projects render the same Expo web build at phone size (react-native-web, not the native app).
  // The iPhone profile runs on Chromium, the one browser CI installs: its own default is WebKit.
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    // The kit spec sets its own phone and desktop widths, so it runs in the chromium project alone.
    {
      name: 'iphone',
      use: { ...devices['iPhone 17'], browserName: 'chromium' },
      testIgnore: 'kit.spec.ts',
    },
    {
      name: 'pixel',
      use: { ...devices['Pixel 9'] },
      testIgnore: 'kit.spec.ts',
    },
  ],
  webServer: [
    {
      // Never an already-running backend: it may be on the system Clock.
      command: 'pnpm --filter @hub/backend start',
      env: { HUB_CLOCK_FIXED_AT: FIXED_AT },
      // /v1 answers 401 without a token, which Playwright counts as up.
      url: `${BACKEND_URL}/v1/account`,
      reuseExistingServer: false,
    },
    {
      command: 'pnpm --filter @hub/app exec expo start --web --port 8081',
      env: { CI: '1' },
      url: 'http://localhost:8081',
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
    },
  ],
});
