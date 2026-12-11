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

// The Home screen stays mounted behind Tasks and its Tasks Module draws rows and checkboxes with the same test
// ids, so a Tasks screen control is the one outside that Module.
const onScreen = (page: Page, id: string) =>
  page.locator(`[data-testid="${id}"]:not([data-testid="module-tasks"] *)`);

const quickAdd = async (page: Page, title: string) => {
  await page.getByTestId('task-quick-add').fill(title);
  await page.getByTestId('task-quick-add-add').click();
  await expect(onScreen(page, `task-row-${title}`)).toBeVisible();
};

// Chooses a view or Task List: beside the list from 1024 px, in the header switcher's Sheet below it.
const choose = async (page: Page, id: string) => {
  if ((page.viewportSize()?.width ?? 0) < 1024)
    await page.getByTestId('tasks-switcher').click();
  await page.getByTestId(id).click();
};

// Add opens once the first sync has brought the Default Task List, the Local Task List the backend provisioned.
const synced = (page: Page) =>
  expect(page.getByTestId('task-quick-add-add')).toBeEnabled({
    timeout: 30_000,
  });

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

  await synced(page);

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
  await choose(page, 'tasks-view-completed');
  await expect(onScreen(page, 'task-row-Buy milk')).toBeVisible();

  // A new Task List, and a Task moved into it from the editor, shows in that list only.
  await choose(page, 'task-list-new');
  await page.getByTestId('task-list-name').fill('Work');
  await page.getByTestId('task-list-name-save').click();
  await choose(page, 'tasks-view-today');
  await quickAdd(page, 'Write report');
  await onScreen(page, 'task-row-Write report').click();
  await page.getByTestId('task-editor-list').click();
  await page.getByRole('option', { name: 'Work' }).click();
  await page.getByTestId('task-editor-save').click();
  await choose(page, 'task-list-item-Work');
  await expect(onScreen(page, 'task-row-Write report')).toBeVisible();
  await choose(page, 'task-list-item-Tasks');
  await expect(onScreen(page, 'task-row-Write report')).toHaveCount(0);

  // A Recurring Task: daily, completed today. The backend rolls it, and after the sync a new open Task with
  // the same title is due tomorrow, in the Default Task List.
  await choose(page, 'tasks-view-today');
  await quickAdd(page, 'Water plants');
  await onScreen(page, 'task-row-Water plants').click();
  await page.getByTestId('task-editor-repeat').click();
  await page.getByRole('option', { name: 'Daily' }).click();
  await page.getByTestId('task-editor-save').click();
  await expect(onScreen(page, 'task-recurring-Water plants')).toBeVisible();
  await onScreen(page, 'task-checkbox-Water plants').click();

  await choose(page, 'task-list-item-Tasks');
  await expect(onScreen(page, 'task-row-Water plants')).toContainText(
    'Fri 4 Dec',
    {
      timeout: 30_000,
    },
  );
  await expect(onScreen(page, 'task-recurring-Water plants')).toBeVisible();
});

// The Tasks list at the sizes its Approved page shows (docs/design/screens.md, Tasks), in both themes and in Arabic.
// Visual baselines: a change to one is made on purpose. Update them with `pnpm e2e tasks.spec --update-snapshots`.
// The phone projects render the same web build, so these run in the chromium project alone, which sets its widths.
const WIDTHS = { phone: 390, tablet: 834, desktop: 1440 } as const;

// A fresh account's Today: a High priority Task with a time and Subtasks, a weekly Low priority one, and a Normal
// one, which shows no badge.
async function openTasks(
  page: Page,
  request: APIRequestContext,
  width: number,
) {
  const email = `e2e-${randomUUID()}@example.com`;
  const password = randomUUID();
  const signUp = await request.post(`${SUPABASE_URL}/auth/v1/signup`, {
    headers: { apikey: SUPABASE_KEY },
    data: { email, password },
  });
  expect(signUp.ok()).toBe(true);

  await page.setViewportSize({ width, height: 900 });
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.goto('/sign-in');
  // By type, not by label, so the Arabic form works too.
  await page.locator('input[type=email]').fill(email);
  await page.locator('input[type=password]').fill(password);
  await page.getByTestId('auth-submit').click();
  await expect(page.getByTestId('module-calendar')).toBeVisible({
    timeout: 30_000,
  });
  await openDestination(page, 'tasks');
  await synced(page);

  const edit = async (title: string, step: () => Promise<void>) => {
    await onScreen(page, `task-row-${title}`).click();
    await step();
    await page.getByTestId('task-editor-save').click();
    await expect(page.getByTestId('task-editor-save')).toHaveCount(0);
  };
  await quickAdd(page, 'Pay the electricity bill');
  await edit('Pay the electricity bill', async () => {
    await page.getByTestId('task-editor-priority-high').click();
    await page.getByTestId('task-editor-due-time').click();
    await page.getByTestId('task-editor-due-time-option-12:00').click();
    for (const step of ['Find the meter number', 'Pay online']) {
      await page.getByTestId('subtask-new').fill(step);
      await page.getByTestId('subtask-new').press('Enter');
      await expect(page.getByTestId(`subtask-checkbox-${step}`)).toBeVisible();
    }
    await page.getByTestId('subtask-checkbox-Find the meter number').click();
  });
  await quickAdd(page, 'Water the balcony plants');
  await edit('Water the balcony plants', async () => {
    await page.getByTestId('task-editor-priority-low').click();
    await page.getByTestId('task-editor-repeat').click();
    await page.getByTestId('task-editor-repeat-option-weekly').click();
  });
  await quickAdd(page, 'Buy groceries for the weekend');
  await expect(
    onScreen(page, 'task-row-Pay the electricity bill'),
  ).toContainText(/1\/2|١\/٢/);
  await page.evaluate(() => document.fonts.ready);
}

// `region` is off, as in shell.spec.ts: the shell's top bar and tab bar sit outside a landmark.
async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .disableRules(['region'])
    .analyze();
  return violations.map((v) => ({
    rule: v.id,
    nodes: v.nodes.map((n) => n.html),
  }));
}

test.describe('tasks list visuals', () => {
  test.beforeEach(({}, info) => {
    test.skip(info.project.name !== 'chromium');
  });

  for (const scheme of ['light', 'dark'] as const) {
    for (const [name, width] of Object.entries(WIDTHS)) {
      test.describe(`tasks list, ${scheme}, ${name}`, () => {
        // Reduced motion, so a Sheet shows in place rather than mid-slide.
        test.use({ colorScheme: scheme, reducedMotion: 'reduce' });

        test('matches its screenshot and has no accessibility violations', async ({
          page,
          request,
        }) => {
          test.slow();
          await openTasks(page, request, width);
          // Normal priority shows no badge.
          await expect(
            onScreen(page, 'task-priority-Buy groceries for the weekend'),
          ).toHaveCount(0);
          await expect(page).toHaveScreenshot(`tasks-${scheme}-${name}.png`);
          expect(await violations(page)).toEqual([]);
        });
      });
    }
  }

  // Below 1024 px the views and Task Lists open from the header switcher in a Sheet.
  test.describe('tasks switcher, light, phone', () => {
    test.use({ colorScheme: 'light', reducedMotion: 'reduce' });

    test('matches its screenshot and has no accessibility violations', async ({
      page,
      request,
    }) => {
      test.slow();
      await openTasks(page, request, WIDTHS.phone);
      await page.getByTestId('tasks-switcher').click();
      await expect(page.getByTestId('task-list-item-Tasks')).toBeVisible();
      await expect(page).toHaveScreenshot('tasks-switcher-light-phone.png');
      expect(await violations(page)).toEqual([]);
    });
  });

  // The web follows the browser's locale, so an Arabic browser shows the list right to left.
  test.describe('tasks list, arabic, light, phone', () => {
    test.use({ locale: 'ar', colorScheme: 'light', reducedMotion: 'reduce' });

    test('matches its screenshot and has no accessibility violations', async ({
      page,
      request,
    }) => {
      test.slow();
      await openTasks(page, request, WIDTHS.phone);
      await expect(page.locator('[dir=rtl]').first()).toBeAttached();
      await expect(page).toHaveScreenshot('tasks-ar-light-phone.png');
      expect(await violations(page)).toEqual([]);
    });
  });
});
