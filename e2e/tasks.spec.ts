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

// The Home screen stays mounted behind Tasks and its Tasks Module draws rows and checkboxes with the same test
// ids, so a Tasks screen control is the one outside that Module.
const onScreen = (page: Page, id: string) =>
  page.locator(`[data-testid="${id}"]:not([data-testid="module-tasks"] *)`);

const quickAdd = async (page: Page, title: string) => {
  await page.getByTestId('task-quick-add').fill(title);
  await page.getByTestId('task-quick-add-submit').click();
  await expect(onScreen(page, `task-row-${title}`)).toBeVisible();
};

test('a User plans Tasks in Task Lists and a completed Recurring Task comes back tomorrow', async ({
  page,
  request,
}) => {
  // The backend Clock is fixed, so "today" is the same day for the browser and for the backend's roll.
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
  await openDestination(page, 'tasks');

  // The first sync brings the Local Task List the backend provisioned, the Default Task List.
  await expect(page.getByTestId('task-list-chip-Tasks')).toBeVisible({
    timeout: 30_000,
  });

  // A Task quick-added in Today is due today, so it shows in Today.
  await quickAdd(page, 'Buy milk');
  await shot(page, 'tasks');

  // Its editor adds a Subtask and ticks it; the row then counts it.
  await onScreen(page, 'task-row-Buy milk').click();
  await page.getByTestId('subtask-new').fill('Oat milk');
  await page.getByTestId('subtask-new').press('Enter');
  await page.getByTestId('subtask-checkbox-Oat milk').click();
  await expect(page.getByTestId('subtask-checkbox-Oat milk')).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await shot(page, 'task-editor');
  await page.getByTestId('task-editor-save').click();
  await expect(onScreen(page, 'task-row-Buy milk')).toContainText(
    '1/1 Subtasks',
  );

  // Completing it moves it to Completed.
  await onScreen(page, 'task-checkbox-Buy milk').click();
  await expect(onScreen(page, 'task-row-Buy milk')).toHaveCount(0);
  await page.getByTestId('tasks-view-completed').click();
  await expect(onScreen(page, 'task-row-Buy milk')).toBeVisible();

  // A new Task List, and a Task moved into it from the editor, shows under that list's chip only.
  await page.getByTestId('task-list-new').fill('Work');
  await page.getByTestId('task-list-new-submit').click();
  await expect(page.getByTestId('task-list-chip-Work')).toBeVisible();
  await page.getByTestId('tasks-view-today').click();
  await quickAdd(page, 'Write report');
  await onScreen(page, 'task-row-Write report').click();
  await page.getByTestId('task-editor-list').click();
  await page.getByRole('option', { name: 'Work' }).click();
  await page.getByTestId('task-editor-save').click();
  await page.getByTestId('task-list-chip-Work').click();
  await expect(onScreen(page, 'task-row-Write report')).toBeVisible();
  await page.getByTestId('task-list-chip-Tasks').click();
  await expect(onScreen(page, 'task-row-Write report')).toHaveCount(0);

  // A Recurring Task: daily, completed today. The backend rolls it, and after the sync a new open Task with
  // the same title is due tomorrow, in the Default Task List.
  await page.getByTestId('tasks-view-today').click();
  await quickAdd(page, 'Water plants');
  await onScreen(page, 'task-row-Water plants').click();
  await page.getByTestId('task-editor-repeat').click();
  await page.getByRole('option', { name: 'Daily' }).click();
  await page.getByTestId('task-editor-save').click();
  await expect(onScreen(page, 'task-recurring-Water plants')).toBeVisible();
  await onScreen(page, 'task-checkbox-Water plants').click();

  await page.getByTestId('task-list-chip-Tasks').click();
  await expect(onScreen(page, 'task-row-Water plants')).toContainText(
    'December 4, 2026',
    {
      timeout: 30_000,
    },
  );
  await expect(onScreen(page, 'task-recurring-Water plants')).toBeVisible();
});
