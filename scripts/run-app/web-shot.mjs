// Signs a throwaway User up on the local Supabase, signs in on the web app,
// waits for the dashboard and saves a screenshot. Run it as
// `scripts/run-app/driver.sh web-shot out.png`: the driver runs it from the
// chosen checkout's root, where createRequire finds @playwright/test.
import { createRequire } from 'node:module';
import { randomUUID } from 'node:crypto';

const require = createRequire(`${process.cwd()}/package.json`);
const { chromium } = require('@playwright/test');

const out = process.argv[2] ?? 'web.png';
const SUPABASE_URL = 'http://127.0.0.1:54321';
// The local stack's publishable key (apps/app/.env.example).
const SUPABASE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

const email = `run-${randomUUID()}@example.com`;
const password = randomUUID();
const res = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
  method: 'POST',
  headers: { apikey: SUPABASE_KEY, 'content-type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
if (!res.ok)
  throw new Error(`sign-up failed: ${res.status} ${await res.text()}`);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
page.on('pageerror', (e) => console.error('[page error]', e.message));
await page.goto('http://localhost:8081/sign-in');
await page.getByLabel('Email').fill(email);
await page.getByLabel('Password').fill(password);
await page.getByTestId('auth-submit').click();
await page.getByTestId('module-calendar').waitFor({ timeout: 60_000 });
await page.screenshot({ path: out });
console.log(`signed in as ${email}; screenshot ${out}`);
await browser.close();
