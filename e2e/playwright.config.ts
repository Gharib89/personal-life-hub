import { execFileSync } from 'node:child_process';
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

// The local stack's secret key, which the backend needs to keep Attachment images in the
// local Storage: read from the running stack, never written here, so the secret scan stays on.
// The specs import this file, so each worker loads it again: the key read once goes into the
// environment the workers inherit, and they skip the read. `--list` starts no server, so it
// reads no key: the turn rung lists the specs with the stack down, in a cloud session too.
function localSecretKey(): string {
  if (process.env.SUPABASE_SECRET_KEY) return process.env.SUPABASE_SECRET_KEY;
  if (process.argv.includes('--list')) return '';
  const status = execFileSync(
    'pnpm',
    ['exec', 'supabase', 'status', '-o', 'env'],
    {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      shell: process.platform === 'win32',
    },
  );
  const key = /^SECRET_KEY="(.+)"$/m.exec(status)?.[1];
  if (!key)
    throw new Error(
      'supabase status printed no SECRET_KEY: is the local stack up?',
    );
  process.env.SUPABASE_SECRET_KEY = key;
  return key;
}

export default defineConfig({
  testDir: '.',
  // Both resolve against this folder, where .gitignore and the CI artifact expect them.
  outputDir: 'test-results',
  forbidOnly: !!process.env.CI,
  // Three at once. The Dashboard screenshots need a rate snapshot, which only exists once another spec advances
  // the Clock and the live rates fetch runs; fewer workers can run them first. Remove with #176.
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
      env: {
        HUB_CLOCK_FIXED_AT: FIXED_AT,
        SUPABASE_SECRET_KEY: localSecretKey(),
      },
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
