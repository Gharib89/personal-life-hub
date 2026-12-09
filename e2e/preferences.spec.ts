import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import {
  BACKEND_URL,
  FIXED_AT,
  SUPABASE_URL,
  SUPABASE_KEY,
} from './playwright.config';
import { shot } from './shot';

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

  // Signing in lands on the dashboard, under the shell's top bar; Preferences opens from the bar's settings button.
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await expect(page.getByTestId('greeting')).toBeVisible();
  await expect(page.getByTestId('top-bar')).toBeVisible();
  await shot(page, 'home');
  await page.getByTestId('open-preferences').click();
  // The Back button is the control only the Preferences screen has.
  await expect(page.getByTestId('back')).toBeVisible();
  // The first sync delivered the row the backend provisioned in the browser's time zone.
  await expect(page.getByLabel('Time zone')).toHaveValue('Africa/Cairo', {
    timeout: 30_000,
  });
  await shot(page, 'preferences');

  // Switching to Arabic re-renders in place, right to left: the hijri switch's track stays at the row's
  // end, now its left end, so its label begins past the track instead of at the row's left edge.
  await page.getByRole('combobox', { name: 'Language' }).click();
  await page.getByRole('option', { name: 'العربية' }).click();
  await page.getByTestId('save').click();
  await expect(page.getByText('التفضيلات', { exact: true })).toBeVisible();
  await shot(page, 'preferences-arabic');
  // The switch's role sits on its whole row, label and track together.
  const switchRow = await page.getByTestId('hijri').boundingBox();
  const label = await page
    .getByText('عرض التاريخ الهجري', { exact: true })
    .boundingBox();
  expect(label!.x).toBeGreaterThan(switchRow!.x + 20);

  // Back returns to the tab Preferences was opened from. The tab stays mounted under Preferences, so its own
  // content is visible either way: what proves the return is Preferences gone and the tab's URL.
  await page.getByTestId('back').click();
  await expect(page.getByTestId('back')).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  // The top bar's link at desktop width, the bottom tab bar's tab below 768 px.
  await page
    .getByTestId('nav-calendar')
    .or(page.getByTestId('tab-calendar'))
    .click();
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
