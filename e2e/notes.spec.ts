import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import {
  BACKEND_URL,
  FIXED_AT,
  SUPABASE_URL,
  SUPABASE_KEY,
} from './playwright.config';
import { openDestination } from './destination';
import { shot } from './shot';

// A valid 1x1 PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const createFolder = async (page: Page, name: string) => {
  await page.getByTestId('folder-new').click();
  await page.getByTestId('folder-name').fill(name);
  await page.getByTestId('folder-save').click();
  await expect(page.getByTestId(`notes-filter-folder-${name}`)).toBeVisible();
};

test('a User keeps Notes in Folders with Tags, a checklist and an image Attachment', async ({
  page,
  request,
}) => {
  // The backend Clock is fixed, as in the Tasks spec, so the browser and the backend agree on "today".
  const clock = await request.post(`${BACKEND_URL}/test/clock/advance`, {
    data: { to: FIXED_AT },
  });
  expect(clock.ok()).toBe(true);

  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);

  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await openDestination(page, 'notes');
  await expect(page.getByTestId('note-new')).toBeVisible({ timeout: 30_000 });

  // A Folder.
  await createFolder(page, 'Recipes');

  // A pinned Note in it, with Tags and a body whose second line is a checklist item.
  await page.getByTestId('note-new').click();
  await page.getByTestId('note-title').fill('Koshari');
  await page.getByTestId('note-folder').click();
  await page.getByRole('option', { name: 'Recipes' }).click();
  await page.getByTestId('note-tags').fill('cooking, family');
  await page.getByTestId('note-body').fill('Rice and pasta\n');
  await page.getByTestId('note-body').press('Control+End');
  await page.getByTestId('note-format-check').click();
  await page.getByTestId('note-body').click();
  await page.getByTestId('note-body').press('Control+End');
  await page.keyboard.type('Buy lentils');
  await page.getByTestId('note-pin').click();
  await page.getByTestId('note-save').click();
  await expect(page.getByTestId('note-row-Koshari')).toBeVisible();
  await expect(page.getByTestId('note-pinned-Koshari')).toBeVisible();

  // A second Note, no Folder, one Tag.
  await page.getByTestId('note-new').click();
  await page.getByTestId('note-title').fill('Report');
  await page.getByTestId('note-tags').fill('family');
  await page.getByTestId('note-body').fill('quarterly numbers');
  await page.getByTestId('note-save').click();
  await expect(page.getByTestId('note-row-Report')).toBeVisible();

  // The pinned Note lists first.
  const rows = page.locator('[data-testid^="note-row-"]');
  await expect(rows.first()).toHaveAttribute('data-testid', 'note-row-Koshari');
  await expect(rows.last()).toHaveAttribute('data-testid', 'note-row-Report');
  await shot(page, 'notes');

  // Search finds a Note by a word in its body; clearing it brings the list back.
  await page.getByTestId('note-search').fill('lentils');
  await expect(page.getByTestId('note-row-Koshari')).toBeVisible();
  await expect(page.getByTestId('note-row-Report')).toHaveCount(0);
  await page.getByTestId('note-search').fill('');
  await expect(page.getByTestId('note-row-Report')).toBeVisible();

  // A Tag filter shows both; a Folder filter only the Note in it.
  await page.getByTestId('notes-filter-tag-family').click();
  await expect(page.getByTestId('note-row-Koshari')).toBeVisible();
  await expect(page.getByTestId('note-row-Report')).toBeVisible();
  await page.getByTestId('notes-filter-folder-Recipes').click();
  await expect(page.getByTestId('note-row-Koshari')).toBeVisible();
  await expect(page.getByTestId('note-row-Report')).toHaveCount(0);

  // Ticking the checklist item in View mode is saved at once and survives a reopen.
  await page.getByTestId('note-row-Koshari').click();
  await page.getByTestId('note-mode-view').click();
  const check = page.locator('[data-testid^="note-check-"]').first();
  await check.click();
  await expect(check).toHaveAttribute('aria-checked', 'true');
  await page.getByTestId('note-cancel').click();
  await page.getByTestId('note-row-Koshari').click();
  await expect(
    page.locator('[data-testid^="note-check-"]').first(),
  ).toHaveAttribute('aria-checked', 'true');

  // An image Attachment, picked through the browser's file chooser, then shown from private Storage.
  await page.getByTestId('note-mode-edit').click();
  const chooserPromise = page.waitForEvent('filechooser');
  await page.getByTestId('note-add-image').click();
  const chooser = await chooserPromise;
  await chooser.setFiles({
    name: 'board.png',
    mimeType: 'image/png',
    buffer: PNG,
  });
  await expect(page.getByTestId('note-add-image')).toBeEnabled({
    timeout: 30_000,
  });
  await expect(page.getByTestId('note-image-error')).toHaveCount(0);
  await page.getByTestId('note-mode-view').click();
  const image = page.locator('[data-testid^="note-image-"] img');
  await expect(image).toBeVisible({ timeout: 30_000 });
  await expect(image).toHaveAttribute(
    'src',
    /\/storage\/v1\/object\/sign\/attachments\//,
  );
  await shot(page, 'note-editor');
});
