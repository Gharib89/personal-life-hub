import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import { FIXED_AT, SUPABASE_URL } from './playwright.config';

// The local stack's publishable key, the same one the app falls back to in development.
const SUPABASE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

// One browser profile is one device of the web platform.
async function signIn(
  browser: Browser,
  email: string,
  password: string,
): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  return page;
}

// The Modules on a page's Layout, in the order they show.
const shown = (page: Page) =>
  page
    .locator('[data-testid^="module-"]')
    .evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-testid')!.slice('module-'.length)),
    );

test('a second web device shows the Layout the first one arranged (BR-02)', async ({
  browser,
  request,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);

  const first = await signIn(browser, email, password);
  expect(await shown(first)).toEqual([
    'calendar',
    'tasks',
    'notes',
    'weather',
    'prayer_times',
  ]);

  await first.getByTestId('arrange').click();
  await first.getByTestId('later-calendar').click();
  await first.getByTestId('hide-notes').click();
  await first.getByTestId('arrange').click();
  const arranged = ['tasks', 'calendar', 'weather', 'prayer_times'];
  await expect.poll(() => shown(first)).toEqual(arranged);

  // The second device signs in after the first uploaded, and the first sync brings the arrangement down.
  const second = await signIn(browser, email, password);
  await expect.poll(() => shown(second), { timeout: 30_000 }).toEqual(arranged);
});
