import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { SUPABASE_KEY, SUPABASE_URL } from './playwright.config';
import { shot } from './shot';

test('a new account adds a Saved Location by search, which becomes the Default Location', async ({
  page,
  request,
}) => {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);

  // Open-Meteo's place search answers from here, so the run needs no outside service.
  await page.route('https://geocoding-api.open-meteo.com/**', (route) =>
    route.fulfill({
      json: {
        results: [
          {
            name: 'Sheikh Zayed',
            admin1: 'Giza',
            country: 'Egypt',
            country_code: 'EG',
            latitude: 30.02,
            longitude: 31.0,
            timezone: 'Africa/Cairo',
          },
        ],
      },
    }),
  );

  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();

  // Until there is a Saved Location, the Modules that need a place show the set-a-location card.
  await expect(page.getByTestId('set-location-weather')).toBeVisible({
    timeout: 30_000,
  });
  await page.getByTestId('set-location-weather-button').click();

  await page.getByLabel('Search for a place').fill('Sheikh Zayed');
  await page.getByTestId('search-place').click();
  await page.getByTestId('result-0').click();
  await page.getByLabel('Name').fill('Work');
  await page.getByTestId('save-location').click();

  // The insert uploads through the backend, which makes it the Default Location, and the download brings
  // that back.
  await expect(page.getByTestId('location-Work')).toContainText(
    'Sheikh Zayed, Egypt',
  );
  await expect(page.getByTestId('location-Work')).toContainText('Default', {
    timeout: 30_000,
  });
  await shot(page, 'locations');

  await page.getByTestId('back').click();
  await expect(page.getByTestId('module-weather')).toBeVisible();
  await expect(page.getByTestId('set-location-weather')).toHaveCount(0);
});
