import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  BACKEND_URL,
  FIXED_AT,
  SUPABASE_KEY,
  SUPABASE_URL,
} from './playwright.config';

// The Prayer Times screen's screenshots are its visual baseline, taken the way dashboard.spec.ts takes the
// Dashboard's: a change to one is made on purpose. Update them with `pnpm e2e prayer.spec --update-snapshots`; the
// committed ones are Linux renders, taken from CI's playwright-report. A wide screen shows Today and Month side by
// side, so desktop takes one picture; a phone shows them under two tabs, so it takes one per tab. The phone projects
// render the same web build, so these run in the chromium project alone, which sets its own widths.
const WIDTHS = { phone: 390, desktop: 1280 } as const;

// A new account whose Default Location is Cairo, so the times follow Egypt's method on the frozen Cairo morning. The
// location goes in through the backend, as the app's upload would put it: the first Saved Location becomes the
// Default Location, and the sign-in's first sync brings both down. The account is provisioned first, in the
// browser's language, as the app's own sign-in would do it.
async function cairoAccount(request: APIRequestContext, language: string) {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);
  const token = await request.post(
    `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
    { headers: { apikey: SUPABASE_KEY }, data: { email, password } },
  );
  expect(token.ok()).toBe(true);
  const headers = {
    authorization: `Bearer ${(await token.json()).access_token}`,
  };
  const account = await request.post(`${BACKEND_URL}/v1/account`, {
    headers,
    data: { timeZone: 'Africa/Cairo', language },
  });
  expect(account.ok()).toBe(true);
  const saved = await request.post(`${BACKEND_URL}/v1/changes`, {
    headers,
    data: {
      table: 'saved_locations',
      op: 'PUT',
      id: randomUUID(),
      data: {
        name: 'Home',
        place: 'Cairo',
        country: 'Egypt',
        country_code: 'EG',
        latitude: 30.0444,
        longitude: 31.2357,
        time_zone: 'Africa/Cairo',
      },
    },
  });
  expect(saved.ok()).toBe(true);
  return { email, password };
}

// The page scrolls inside react-native-web's ScrollView, so the viewport grows to the content's height. The
// Dashboard stays mounted under the screen it opened, so the measure takes the landmark holding this screen.
async function fitHeight(page: Page, width: number) {
  await page.evaluate(() => document.fonts.ready);
  const height = await page
    .getByRole('main')
    .filter({ has: page.getByTestId('prayer-screen') })
    .evaluate((el) => el.getBoundingClientRect().bottom);
  await page.setViewportSize({
    width,
    height: Math.max(800, Math.ceil(height)),
  });
}

async function openPrayerTimes(
  page: Page,
  request: APIRequestContext,
  width: number,
  language: string,
) {
  await page.setViewportSize({ width, height: 800 });
  const { email, password } = await cairoAccount(request, language);
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  // By type, not by label, so the Arabic sign-in form works too.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  // The Module's month link opens the screen once the Default Location has synced down.
  await page.getByTestId('prayer-month-link').click();
  await expect(page.getByTestId('prayer-screen')).toBeVisible({
    timeout: 30_000,
  });
  await fitHeight(page, width);
}

for (const language of ['en', 'ar'] as const) {
  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, width] of Object.entries(WIDTHS)) {
      // The web follows the browser's locale, so an Arabic browser shows the screen right to left.
      const prefix = `prayer${language === 'ar' ? '-ar' : ''}-${scheme}-${name}`;

      test.describe(`prayer times, ${language}, ${scheme}, ${name}`, () => {
        test.use({ locale: language, colorScheme: scheme });
        test.beforeEach(({}, info) => {
          test.skip(info.project.name !== 'chromium');
        });

        test('matches its screenshots', async ({ page, request }) => {
          await openPrayerTimes(page, request, width, language);
          if (language === 'ar')
            await expect(page.locator('[dir=rtl]').first()).toBeAttached();
          if (name === 'desktop') {
            await expect(page.getByTestId('prayer-month-table')).toBeVisible();
            await expect(page).toHaveScreenshot(`${prefix}.png`);
            return;
          }
          await expect(page.getByTestId('prayer-today-rows')).toBeVisible();
          await expect(page).toHaveScreenshot(`${prefix}-today.png`);
          await page.getByTestId('prayer-view-month').click();
          await expect(page.getByTestId('prayer-month-list')).toBeVisible();
          await fitHeight(page, width);
          await expect(page).toHaveScreenshot(`${prefix}-month.png`);
        });
      });
    }
  }
}
