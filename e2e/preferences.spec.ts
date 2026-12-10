import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import {
  BACKEND_URL,
  FIXED_AT,
  SUPABASE_URL,
  SUPABASE_KEY,
} from './playwright.config';
import { openDestination } from './destination';
import { shot } from './shot';

async function freshAccount(request: APIRequestContext) {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);
  return { email, password };
}

async function signIn(page: Page, email: string, password: string) {
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  // By type, not by label, so the Arabic form works too.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
}

// Opens a section from the list of sections. On a phone a row's text runs on into the section's summary.
async function openSection(page: Page, label: string) {
  await page
    .getByTestId('settings-list')
    .getByText(label, { exact: true })
    .click();
}

test('signs in on a frozen Cairo morning and sees Preferences', async ({
  page,
  request,
}) => {
  // The backend Clock is fixed: its test control answers, and stands at FIXED_AT.
  const clock = await request.post(`${BACKEND_URL}/test/clock/advance`, {
    data: { to: FIXED_AT },
  });
  expect(clock.ok()).toBe(true);
  expect(await clock.json()).toMatchObject({ now: FIXED_AT });

  const { email, password } = await freshAccount(request);
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  expect(await page.evaluate(() => new Date().toISOString())).toBe(FIXED_AT);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();

  // Signing in lands on the dashboard, under the shell's top bar; Preferences opens from the bar's settings button.
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId('greeting')).toBeVisible();
  await expect(page.getByTestId('top-bar')).toBeVisible();
  await shot(page, 'home');
  await page.getByTestId('open-preferences').click();
  // The list of sections is what only Preferences has.
  await expect(page.getByTestId('settings-list')).toBeVisible({
    timeout: 30_000,
  });
  // From 1024 px a section's page shows beside the list; below it each section opens alone, with its own Back.
  const alone = page.viewportSize()!.width < 1024;
  await openSection(page, 'Language and region');
  // The first sync delivered the row the backend provisioned in the browser's time zone.
  await expect(page.getByLabel('Time zone')).toHaveValue('Africa/Cairo', {
    timeout: 30_000,
  });
  await shot(page, 'preferences');

  // Choosing Arabic saves it and re-renders in place, right to left: the hijri switch stays at the row's end,
  // now its left end, and its label at the row's start, now its right.
  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'العربية' }).click();
  await expect(page.getByText('اللغة والمنطقة').first()).toBeVisible();
  await shot(page, 'preferences-arabic');
  const hijriSwitch = await page.getByTestId('hijri').boundingBox();
  const label = await page
    .getByText('عرض التاريخ الهجري', { exact: true })
    .boundingBox();
  expect(label!.x).toBeGreaterThan(hijriSwitch!.x + hijriSwitch!.width);

  // Back returns to the tab Preferences was opened from; a section shown alone goes back to the list first. The
  // tab stays mounted under Preferences, so its own content is visible either way: what proves the return is
  // Preferences gone and the tab's URL.
  if (alone) {
    await page.getByTestId('back').click();
    await expect(page.getByTestId('settings-list')).toBeVisible();
  }
  await page.getByTestId('back').click();
  await expect(page.getByTestId('back')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  await openDestination(page, 'calendar');
  await expect(page).toHaveURL(/\/calendar$/);
  await shot(page, 'calendar');
  await page.getByTestId('open-preferences').click();
  await expect(page.getByTestId('back')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page.getByTestId('back')).toHaveCount(0);
  await expect(page).toHaveURL(/\/calendar$/);

  // Opened by its URL, Preferences has nothing to go back to: Back replaces it with Home, so no hidden copy
  // stays mounted under Home to answer the next open with two Back buttons.
  await page.goto('/preferences');
  await expect(page.getByTestId('back')).toBeVisible();
  await page.getByTestId('back').click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByTestId('back')).toHaveCount(0);
  await page.getByTestId('open-preferences').click();
  await expect(page.getByTestId('back')).toHaveCount(1);
});

// Preferences at the sizes its Approved pages show (docs/design/screens.md, Preferences), as visual baselines: a
// change to one is made on purpose. Update them with `pnpm e2e preferences.spec --update-snapshots`. They set
// their own widths, so they run in the chromium project alone.
test.describe('Preferences pages', () => {
  const WIDTH = { phone: 390, desktop: 1440 } as const;

  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'chromium');
  });

  async function openPreferences(
    page: Page,
    request: APIRequestContext,
    width: number,
  ) {
    await page.setViewportSize({ width, height: 1000 });
    const { email, password } = await freshAccount(request);
    await signIn(page, email, password);
    await page.goto('/preferences');
    await expect(page.getByTestId('settings-list')).toBeVisible({
      timeout: 30_000,
    });
    await page.evaluate(() => document.fonts.ready);
    return email;
  }

  // What differs from run to run: the account's address, and the sync status beside the version.
  const masks = (page: Page, email: string) => [
    page.getByText(email),
    page.getByText(/^Version /),
    page.getByText(/^الإصدار /),
  ];

  async function violations(page: Page) {
    const { violations } = await new AxeBuilder({ page }).analyze();
    return violations.map((v) => ({
      rule: v.id,
      nodes: v.nodes.map((n) => n.html),
    }));
  }

  // A region page whose values do not change: the time zone the backend provisioned, and hijri dates on, so
  // the Hijri Adjustment shows.
  async function regionPage(page: Page) {
    await openSection(page, 'Language and region');
    await expect(page.getByLabel('Time zone')).toHaveValue('Africa/Cairo', {
      timeout: 30_000,
    });
    await page.getByTestId('hijri').click();
    await expect(page.getByTestId('hijri-adjustment')).toBeVisible();
    await expect(
      page.getByTestId('row-hijri').getByText('Saved', { exact: true }),
    ).toBeVisible();
  }

  for (const scheme of ['light', 'dark'] as const) {
    test.describe(scheme, () => {
      test.use({ colorScheme: scheme });

      test('desktop: Language and region beside the list, then Account', async ({
        page,
        request,
      }) => {
        test.slow();
        const email = await openPreferences(page, request, WIDTH.desktop);
        await regionPage(page);
        await expect(page).toHaveScreenshot(
          `preferences-region-${scheme}-desktop.png`,
          { mask: masks(page, email) },
        );
        expect(await violations(page)).toEqual([]);

        await openSection(page, 'Account');
        await expect(page.getByText('Coming soon')).toHaveCount(4);
        await expect(page).toHaveScreenshot(
          `preferences-account-${scheme}-desktop.png`,
          { mask: masks(page, email) },
        );
        expect(await violations(page)).toEqual([]);
      });

      test('phone: the list of sections, then Language and region alone', async ({
        page,
        request,
      }) => {
        test.slow();
        const email = await openPreferences(page, request, WIDTH.phone);
        await expect(page).toHaveScreenshot(
          `preferences-list-${scheme}-phone.png`,
          { mask: masks(page, email) },
        );
        expect(await violations(page)).toEqual([]);

        await regionPage(page);
        await expect(page.getByTestId('settings-list')).toHaveCount(0);
        await expect(page).toHaveScreenshot(
          `preferences-region-${scheme}-phone.png`,
          { mask: masks(page, email) },
        );
        expect(await violations(page)).toEqual([]);
      });
    });
  }

  // The web follows the browser's locale, so an Arabic browser shows Preferences right to left.
  test.describe('arabic', () => {
    test.use({ locale: 'ar', colorScheme: 'light' });

    test('phone: Language and region, right to left', async ({
      page,
      request,
    }) => {
      test.slow();
      const email = await openPreferences(page, request, WIDTH.phone);
      await expect(page.locator('[dir=rtl]').first()).toBeAttached();
      await openSection(page, 'اللغة والمنطقة');
      await page.getByTestId('hijri').click();
      await expect(page.getByTestId('hijri-adjustment')).toBeVisible();
      await expect(page.getByText('تم الحفظ')).toBeVisible();
      await expect(page).toHaveScreenshot(
        'preferences-region-ar-light-phone.png',
        {
          mask: masks(page, email),
        },
      );
      expect(await violations(page)).toEqual([]);
    });
  });
});
