import { randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, Page } from '@playwright/test';
import { openDestination } from './destination';
import { FIXED_AT, SUPABASE_URL, SUPABASE_KEY } from './playwright.config';
import { shot } from './shot';

// The Task editor at the sizes its Approved page shows (docs/design/screens.md, Tasks): a full-height sheet on a
// phone, a side panel beside the list on a desktop, and the date picker on a phone. Visual baselines: a change to
// one is made on purpose. Update them with `pnpm e2e task-editor.spec --update-snapshots`. The phone projects
// render the same web build, so these run in the chromium project alone, which sets its own widths.
const SIZES = { phone: 390, desktop: 1440 } as const;
const TITLE = 'Call the bank about the card renewal';

test.beforeEach(({}, info) => {
  test.skip(info.project.name !== 'chromium');
});

// The Home screen stays mounted behind Tasks and its Tasks Module draws rows with the same test ids, so a Tasks
// screen control is the one outside that Module.
const onScreen = (page: Page, id: string) =>
  page.locator(`[data-testid="${id}"]:not([data-testid="module-tasks"] *)`);

// A fresh account with one Task open in the editor: notes, a time and three Subtasks, the first ticked. Returns
// the account's sign-in, for a second device.
async function openEditor(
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
  await openTasks(page, email, password, width);

  await page.getByTestId('task-quick-add').fill(TITLE);
  await page.getByTestId('task-quick-add-add').click();
  await onScreen(page, `task-row-${TITLE}`).click();
  await page
    .getByTestId('task-editor-notes')
    .fill('Ask when the new card arrives and whether the annual fee changes.');
  await page.getByTestId('task-editor-due-time').click();
  await page.getByTestId('task-editor-due-time-option-14:30').click();
  for (const step of [
    'Find the card number',
    'Ask about the annual fee',
    'Confirm the delivery address',
  ]) {
    await page.getByTestId('subtask-new').fill(step);
    await page.getByTestId('subtask-new').press('Enter');
    await expect(page.getByTestId(`subtask-checkbox-${step}`)).toBeVisible();
  }
  await page.getByTestId('subtask-checkbox-Find the card number').click();
  await expect(
    page.getByTestId('subtask-checkbox-Find the card number'),
  ).toHaveAttribute('aria-checked', 'true');
  await page.evaluate(() => document.fonts.ready);
  return { email, password };
}

// Signs in at `width` and opens the Tasks screen.
async function openTasks(
  page: Page,
  email: string,
  password: string,
  width: number,
) {
  await page.setViewportSize({ width, height: 1000 });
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
  // Add opens once the first sync has brought the Default Task List.
  await expect(page.getByTestId('task-quick-add-add')).toBeEnabled({
    timeout: 30_000,
  });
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

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, width] of Object.entries(SIZES)) {
    test.describe(`task editor, ${scheme}, ${name}`, () => {
      // Reduced motion, so the sheet shows in place rather than mid-slide.
      test.use({ colorScheme: scheme, reducedMotion: 'reduce' });

      test('matches its screenshot and has no accessibility violations', async ({
        page,
        request,
      }) => {
        test.slow();
        await openEditor(page, request, width);
        await expect(page).toHaveScreenshot(
          `task-editor-${scheme}-${name}.png`,
        );
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}

// The web follows the browser's locale, so an Arabic browser shows the editor right to left.
for (const [name, width] of Object.entries(SIZES)) {
  test.describe(`task editor, arabic, light, ${name}`, () => {
    test.use({ locale: 'ar', colorScheme: 'light', reducedMotion: 'reduce' });

    test('matches its screenshot and has no accessibility violations', async ({
      page,
      request,
    }) => {
      test.slow();
      await openEditor(page, request, width);
      await expect(page.locator('[dir=rtl]').first()).toBeAttached();
      await expect(page).toHaveScreenshot(`task-editor-ar-light-${name}.png`);
      expect(await violations(page)).toEqual([]);
    });
  });
}

// The desktop artboard shows the time picker open over the side panel.
test.describe('task editor time picker, light, desktop', () => {
  test.use({ colorScheme: 'light', reducedMotion: 'reduce' });

  test('opens the kit time picker, and an option sets the due time', async ({
    page,
    request,
  }) => {
    test.slow();
    await openEditor(page, request, SIZES.desktop);
    await page.getByTestId('task-editor-due-time').click();
    await expect(
      page.getByTestId('task-editor-due-time-option-15:00'),
    ).toBeVisible();
    await expect(page).toHaveScreenshot('task-editor-time-light-desktop.png');
    expect(await violations(page)).toEqual([]);
    await page.getByTestId('task-editor-due-time-option-15:00').click();
    await expect(page.getByTestId('task-editor-due-time')).toContainText(
      '15:00',
    );
  });
});

test.describe('task editor date picker, light, phone', () => {
  test.use({ colorScheme: 'light', reducedMotion: 'reduce' });

  test('opens the kit date picker, and Done sets the due date', async ({
    page,
    request,
  }) => {
    test.slow();
    await openEditor(page, request, SIZES.phone);
    await page.getByTestId('task-editor-due-date').click();
    await page.getByTestId('task-editor-due-date-tomorrow').click();
    await expect(page).toHaveScreenshot('task-editor-picker-light-phone.png');
    expect(await violations(page)).toEqual([]);
    await page.getByTestId('task-editor-due-date-done').click();
    // FIXED_AT is Thursday 3 December 2026, so Tomorrow is the 4th.
    await expect(page.getByTestId('task-editor-due-date')).toContainText('4');
  });
});

// One browser profile is one device of the web platform: a Subtask removed on one is gone on the other once the
// removal has synced through the backend.
test.describe('task editor subtask removal, light, desktop', () => {
  test.use({ colorScheme: 'light', reducedMotion: 'reduce' });

  test('removes a Subtask, and another device no longer has it', async ({
    page,
    request,
    browser,
  }) => {
    test.slow();
    const { email, password } = await openEditor(page, request, SIZES.desktop);
    await shot(page, 'task-editor-subtasks');
    const removed = 'Ask about the annual fee';
    await page.getByRole('button', { name: `Remove ${removed}` }).click();
    await expect(page.getByTestId(`subtask-checkbox-${removed}`)).toHaveCount(
      0,
    );

    const other = await (await browser.newContext()).newPage();
    await openTasks(other, email, password, SIZES.desktop);
    await onScreen(other, `task-row-${TITLE}`).click();
    await expect(
      other.getByTestId('subtask-checkbox-Confirm the delivery address'),
    ).toBeVisible({ timeout: 30_000 });
    await expect(other.getByTestId(`subtask-checkbox-${removed}`)).toHaveCount(
      0,
      { timeout: 30_000 },
    );
    await other.context().close();
  });
});
