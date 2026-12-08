import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { BACKEND_URL, FIXED_AT, SUPABASE_URL } from './playwright.config';

// The local stack's publishable key, the same one the app falls back to in development.
const SUPABASE_KEY = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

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

  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);

  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  expect(await page.evaluate(() => new Date().toISOString())).toBe(FIXED_AT);

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();

  // Signing in lands on the dashboard; Preferences opens from it.
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await page.getByTestId('open-preferences').click();
  // The dashboard stays mounted beneath Preferences, so its own button also reads "Preferences": look for
  // the control only the Preferences screen has.
  await expect(page.getByTestId('open-dashboard')).toBeVisible();
  // The first sync delivered the row the backend provisioned in the browser's time zone.
  await expect(page.getByLabel('Time zone')).toHaveValue('Africa/Cairo', {
    timeout: 30_000,
  });

  // Switching to Arabic re-renders in place, right to left: the hijri switch's track stays at the row's
  // end, now its left end, so its label begins past the track instead of at the row's left edge.
  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'العربية' }).click();
  await page.getByTestId('save').click();
  await expect(page.getByTestId('open-dashboard')).toHaveText(/الرئيسية/);
  // The switch's role sits on its whole row, label and track together.
  const switchRow = await page.getByTestId('hijri').boundingBox();
  const label = await page
    .getByText('عرض التاريخ الهجري', { exact: true })
    .boundingBox();
  expect(label!.x).toBeGreaterThan(switchRow!.x + 20);
});
