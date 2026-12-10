import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { SUPABASE_URL, SUPABASE_KEY } from './playwright.config';

// Where the app lands with no path, and after signing out: sign-in with no session, the dashboard with one. The
// kit page opens only when asked for by its URL. Routing is the same web build in every project, so these run in
// the chromium project alone.
test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'chromium');
});

async function signIn(page: Page, request: APIRequestContext) {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
}

test('signed out, / lands on sign-in', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('auth-submit')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('signed in, / lands on the dashboard', async ({ page, request }) => {
  await signIn(page, request);
  await page.goto('/');
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
});

test('signing out lands on sign-in', async ({ page, request }) => {
  await signIn(page, request);
  await page.getByTestId('open-preferences').click();
  // Sign out is a row of Preferences' Account section.
  await page
    .getByTestId('settings-list')
    .getByText('Account', { exact: true })
    .click();
  await page.getByTestId('sign-out').click();
  await expect(page.getByTestId('auth-submit')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page).toHaveURL(/\/sign-in$/);
});

test('signed in, /kit still opens the kit', async ({ page, request }) => {
  await signIn(page, request);
  await page.goto('/kit');
  await expect(page.getByTestId('kit')).toBeVisible({ timeout: 30_000 });
});
