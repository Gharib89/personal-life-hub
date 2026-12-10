import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { openDestination } from './destination';
import { FIXED_AT, SUPABASE_URL, SUPABASE_KEY } from './playwright.config';

// The Shell and the sign-in and sign-up forms at the sizes their Approved pages show (docs/design/screens.md,
// Shell and sign-in), as visual baselines: a change to one is made on purpose. Update them with
// `pnpm e2e shell.spec --update-snapshots`. The phone projects render the same web build, so these run in the
// chromium project alone, which sets its own widths.
const SHELL = { phone: 390, tablet: 834, desktop: 1440 } as const;
const AUTH = { phone: 390, desktop: 1440 } as const;

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'chromium');
});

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

async function openSignIn(page: Page, width: number) {
  await page.setViewportSize({ width, height: 900 });
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  await expect(page.getByTestId('auth-submit')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

// The Calendar, the one Destination still a placeholder, so the frame shows around content that never changes.
async function openShell(
  page: Page,
  request: APIRequestContext,
  width: number,
) {
  const { email, password } = await freshAccount(request);
  await openSignIn(page, width);
  // By type, not by label, so the Arabic form works too.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await openDestination(page, 'calendar');
  // By its text: Home's greeting has a date too, mounted under the Calendar's tab.
  await expect(
    page.getByText(/^(Calendar is on its way|التقويم في الطريق)$/),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

// `region` is off, as in dashboard.spec.ts: the shell's top bar and tab bar sit outside a landmark.
async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .disableRules(['region'])
    .analyze();
  return violations.map((v) => ({
    rule: v.id,
    nodes: v.nodes.map((n) => n.html),
  }));
}

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, width] of Object.entries(SHELL)) {
    test.describe(`shell, ${scheme}, ${name}`, () => {
      test.use({ colorScheme: scheme });

      test('matches its screenshot and has no accessibility violations', async ({
        page,
        request,
      }) => {
        test.slow();
        await openShell(page, request, width);
        await expect(page.getByTestId('bell')).toHaveCount(0);
        // The tablet keeps the search icon; only the desktop has room for the field.
        await expect(
          page.getByTestId(width >= 1024 ? 'search-field' : 'search'),
        ).toBeVisible();
        await expect(page).toHaveScreenshot(`shell-${scheme}-${name}.png`);
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}

// The web follows the browser's locale, so an Arabic browser shows the Shell right to left.
test.describe('shell, arabic, light, phone', () => {
  test.use({ locale: 'ar', colorScheme: 'light' });

  test('matches its screenshot and has no accessibility violations', async ({
    page,
    request,
  }) => {
    test.slow();
    await openShell(page, request, SHELL.phone);
    await expect(page.locator('[dir=rtl]').first()).toBeAttached();
    await expect(page).toHaveScreenshot('shell-ar-light-phone.png');
    expect(await violations(page)).toEqual([]);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, width] of Object.entries(AUTH)) {
    test.describe(`sign-in and sign-up, ${scheme}, ${name}`, () => {
      test.use({ colorScheme: scheme });

      test('match their screenshots and have no accessibility violations', async ({
        page,
      }) => {
        await openSignIn(page, width);
        await expect(page).toHaveScreenshot(`sign-in-${scheme}-${name}.png`);
        expect(await violations(page)).toEqual([]);
        await page.getByText('New here? Create an account').click();
        await expect(page).toHaveURL(/\/sign-up$/);
        // A fresh load, as the stack keeps the sign-in form mounted under the one it pushed.
        await page.goto('/sign-up');
        await page.evaluate(() => document.fonts.ready);
        await expect(page.getByTestId('auth-submit')).toHaveText(
          'Create account',
        );
        await expect(page).toHaveScreenshot(`sign-up-${scheme}-${name}.png`);
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}

test.describe('sign-in errors, light, phone', () => {
  // Reduced motion, so the Toast shows without its fade: Animated reads Date.now, which the fixed clock stops,
  // so the fade never leaves opacity 0 and the picture would show no Toast.
  test.use({ colorScheme: 'light', reducedMotion: 'reduce' });

  test('an empty form shows field errors, and a wrong password a Toast', async ({
    page,
  }) => {
    await openSignIn(page, AUTH.phone);
    await page.getByTestId('auth-submit').click();
    await expect(page.getByText('Enter your email')).toBeVisible();
    await expect(page.getByText('Enter your password')).toBeVisible();
    expect(await violations(page)).toEqual([]);

    // An address with no account, which Supabase Auth refuses as it refuses a wrong password, and which keeps
    // the picture the same on every run.
    await page.locator('input[type=email]').fill('laila.hassan@example.com');
    await page.locator('input[type=password]').fill('nile-sunset-48');
    await page.getByTestId('auth-submit').click();
    const toast = page.getByText(
      "Couldn't sign in: the email or the password is wrong. Check both and try again.",
    );
    await expect(toast).toBeVisible();
    await expect(page).toHaveScreenshot('sign-in-error-light-phone.png');
    expect(await violations(page)).toEqual([]);
  });

  test('while it sends, the button is busy and the form is locked', async ({
    page,
  }) => {
    await openSignIn(page, AUTH.phone);
    // The sign-in request never answers, so the form stays in its busy state for the picture.
    await page.route('**/auth/v1/token**', () => {});
    await page.locator('input[type=email]').fill('laila.hassan@example.com');
    await page.locator('input[type=password]').fill('nile-sunset-48');
    await page.getByTestId('auth-submit').click();
    await expect(page.getByTestId('auth-submit')).toHaveAttribute(
      'aria-busy',
      'true',
    );
    await expect(page.getByText('Signing in…')).toBeVisible();
    await expect(page).toHaveScreenshot('sign-in-busy-light-phone.png');
    expect(await violations(page)).toEqual([]);
  });
});
