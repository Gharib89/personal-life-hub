import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Browser, Page } from '@playwright/test';
import { FIXED_AT, SUPABASE_URL, SUPABASE_KEY } from './playwright.config';
import { shot } from './shot';

// One browser profile is one device of the web platform.
async function signIn(
  browser: Browser,
  email: string,
  password: string,
): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  return signInPage(page, email, password);
}

async function signInPage(
  page: Page,
  email: string,
  password: string,
): Promise<Page> {
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  // By role and type, not by label, so the Arabic sign-in form works too.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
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
    'rates',
  ]);

  await first.getByTestId('arrange').click();
  await first.getByTestId('menu-calendar').click();
  await first.getByTestId('later-calendar').click();
  // Closing a menu returns focus to its button, which scrolls the Calendar back into view, and the move redraws the
  // Layout: both land a moment after the click. Scrolled before them, a phone's short window can end with the Notes
  // button near its bottom and the Notes menu below it (#214).
  await expect(first.getByTestId('menu-calendar')).toBeFocused();
  await expect
    .poll(() => shown(first))
    .toEqual([
      'tasks',
      'calendar',
      'notes',
      'weather',
      'prayer_times',
      'rates',
    ]);
  // A Module's menu opens below its button and does not flip to stay on screen, so the Notes menu is opened with
  // its button at the top of the window, where all of the menu fits.
  await first
    .getByTestId('menu-notes')
    .evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await first.getByTestId('menu-notes').click();
  await first.getByTestId('hide-notes').click();
  await first.getByTestId('done').click();
  const arranged = ['tasks', 'calendar', 'weather', 'prayer_times', 'rates'];
  await expect.poll(() => shown(first)).toEqual(arranged);
  await shot(first, 'layout-first');

  // The second device signs in after the first uploaded, and the first sync brings the arrangement down.
  const second = await signIn(browser, email, password);
  await expect.poll(() => shown(second), { timeout: 30_000 }).toEqual(arranged);
  await shot(second, 'layout-second');
});

// The Dashboard's screenshots are its visual baseline, taken the way kit.spec.ts takes the kit's: a change to one
// is made on purpose. Update them with `pnpm e2e dashboard.spec --update-snapshots`. The phone projects render the
// same web build, so these run in the chromium project alone, which sets its own widths.
const WIDTHS = { phone: 390, tablet: 834, desktop: 1280 } as const;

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

// The page scrolls inside react-native-web's ScrollView, so the viewport grows to the content's height.
async function fitHeight(page: Page, width: number) {
  await page.evaluate(() => document.fonts.ready);
  const height = await page
    .getByRole('main')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  await page.setViewportSize({
    width,
    height: Math.max(800, Math.ceil(height)),
  });
}

async function openDashboard(
  page: Page,
  request: APIRequestContext,
  width: number,
) {
  await page.setViewportSize({ width, height: 800 });
  const { email, password } = await freshAccount(request);
  await signInPage(page, email, password);
  await expect(page.getByTestId('module-rates')).toBeVisible();
  // The stored rates arrive through sync after the card renders; until then it shows Rates unavailable.
  await expect(page.getByTestId('rates-result')).toBeVisible();
  await fitHeight(page, width);
}

// The e2e backend stores the live exchange-rate table when a job runs (rates/fetch.ts), so the converter's result
// changes with the day and the runner, and its width moves the currency picker beside it right to left. Every
// Dashboard screenshot masks that whole row; RatesModule.test.tsx covers the value. The Retrieved row is masked
// too, whole, since its text's width varies: it shows when the stored table was fetched, which on a reused local
// stack is a real time, not the frozen one.
function liveRate(page: Page) {
  return {
    mask: [
      page.getByTestId('rates-result').locator('..'),
      page.getByTestId('rates-retrieved').locator('..'),
    ],
  };
}

// `region` is off: the shell's top bar and tab bar (core/ui, shared by every screen) sit outside a landmark, a
// finding of the shell and not of the Dashboard. Arrange mode also turns `color-contrast` off, because it dims
// every Module's body on purpose (the body takes no input there) and WCAG 1.4.3 exempts inactive components.
async function violations(page: Page, off: string[] = []) {
  const { violations } = await new AxeBuilder({ page })
    .disableRules(['region', ...off])
    .analyze();
  return violations.map((v) => ({
    rule: v.id,
    nodes: v.nodes.map((n) => n.html),
  }));
}

test.describe('dashboard visuals', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'chromium');
  });

  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, width] of Object.entries(WIDTHS)) {
      test.describe(`dashboard, ${scheme}, ${name}`, () => {
        test.use({ colorScheme: scheme });

        test('matches its screenshot', async ({ page, request }) => {
          await openDashboard(page, request, width);
          await expect(page).toHaveScreenshot(
            `dashboard-${scheme}-${name}.png`,
            liveRate(page),
          );
        });

        test('has no accessibility violations', async ({ page, request }) => {
          test.slow();
          await openDashboard(page, request, width);
          expect(await violations(page)).toEqual([]);
        });

        // Phone has its own Arrange row (DESIGN.md, Greeting header) and a floating Add, so each width gets both.
        test('matches its Arrange mode and Add chooser screenshots', async ({
          page,
          request,
        }) => {
          test.slow();
          await openDashboard(page, request, width);
          await page.getByTestId('arrange').click();
          await expect(page.getByTestId('arrange-mode')).toBeVisible();
          await fitHeight(page, width);
          await expect(page).toHaveScreenshot(
            `dashboard-arrange-${scheme}-${name}.png`,
            liveRate(page),
          );
          expect(await violations(page, ['color-contrast'])).toEqual([]);
          await page.getByTestId('done').click();
          await page.getByTestId('add').click();
          await expect(page.getByTestId('add-chooser')).toBeVisible();
          await expect(page).toHaveScreenshot(
            `dashboard-add-${scheme}-${name}.png`,
            liveRate(page),
          );
        });
      });
    }
  }

  // The web follows the browser's locale, so an Arabic browser shows the Dashboard right to left.
  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, width] of Object.entries(WIDTHS)) {
      test.describe(`dashboard, arabic, ${scheme}, ${name}`, () => {
        test.use({ locale: 'ar', colorScheme: scheme });

        test('matches its screenshot', async ({ page, request }) => {
          await openDashboard(page, request, width);
          await expect(page.getByTestId('greeting')).toContainText(
            'صباح الخير',
          );
          await expect(page.locator('[dir=rtl]').first()).toBeAttached();
          await expect(page).toHaveScreenshot(
            `dashboard-ar-${scheme}-${name}.png`,
            liveRate(page),
          );
        });
      });
    }
  }
});
