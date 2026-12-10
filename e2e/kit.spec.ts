import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { FIXED_AT } from './playwright.config';

// The kit page (/kit, development builds only) shows every core/ui component in its variants and states. Its
// screenshots are the visual baseline: a change to one is made on purpose, and the PR that makes it says why.
// Update them with `pnpm e2e kit.spec --update-snapshots`.

const WIDTHS = { phone: 390, desktop: 1280 } as const;

// The page scrolls inside react-native-web's ScrollView, not the document, so a full-page screenshot would hold
// only the viewport: the viewport grows to the kit's height instead.
async function openKit(page: Page, width: number) {
  // The date picker rings today, so the page's clock stands still for its screenshots.
  await page.clock.setFixedTime(new Date(FIXED_AT));
  await page.setViewportSize({ width, height: 800 });
  await page.goto('/kit');
  await expect(page.getByTestId('kit')).toBeVisible({ timeout: 30_000 });
  await page.evaluate(() => document.fonts.ready);
  // The main landmark holds the scrolling content, so its bottom is the kit's full height.
  const height = await page
    .getByRole('main')
    .evaluate((el) => el.getBoundingClientRect().bottom);
  await page.setViewportSize({ width, height: Math.ceil(height) });
}

// Each violation's rule and the markup of every node it failed on, short enough to read in a CI log.
async function violations(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => ({
    rule: v.id,
    nodes: v.nodes.map((n) => n.html),
  }));
}

// react-native-web's Modal container carries aria-modal at once but its dialog role only an effect later, once
// it is the active Modal; Playwright's getByRole('dialog') already matches it before then, so wait on the role.
const modal = (page: Page) => page.locator('[aria-modal]');

async function openOverlay(page: Page, trigger: string) {
  await page.getByTestId(trigger).click();
  await expect(modal(page)).toHaveAttribute('role', 'dialog');
}

// Escape is react-native-web's request to close the active Modal.
async function closeOverlay(page: Page) {
  await page.keyboard.press('Escape');
  await expect(modal(page)).toHaveCount(0);
}

// One control per component that draws its own keyboard focus ring, the inverse Card's button for the ring drawn
// in the card's text colour.
const FOCUSABLE = {
  field: (page: Page) => page.getByRole('textbox', { name: 'Empty' }),
  select: (page: Page) => page.getByTestId('kit-select'),
  tabs: (page: Page) => page.getByTestId('kit-tabs-week'),
  switch: (page: Page) => page.getByTestId('kit-switch'),
  checkbox: (page: Page) => page.getByTestId('kit-checkbox'),
  'inverse-button': (page: Page) =>
    page.getByRole('button', { name: 'Inverse action' }),
  'list-row': (page: Page) => page.getByTestId('kit-list-row'),
  'top-bar': (page: Page) => page.getByTestId('nav-home').first(),
  'tab-bar': (page: Page) => page.getByTestId('tab-home'),
  fab: (page: Page) => page.getByTestId('kit-fab'),
  'toast-action': (page: Page) =>
    page.getByRole('alert').getByRole('button', { name: 'Try again' }).first(),
  chip: (page: Page) => page.getByTestId('kit-chip-Work'),
  date: (page: Page) => page.getByTestId('kit-date'),
  time: (page: Page) => page.getByTestId('kit-time'),
  notes: (page: Page) => page.getByTestId('kit-notes'),
  'quick-add': (page: Page) => page.getByTestId('kit-quick-add'),
  'settings-list': (page: Page) =>
    page
      .getByRole('navigation', { name: 'Preferences' })
      .getByRole('button', { name: 'Tasks' }),
};

// The ring is an outline outside the control's box, so the clip takes a margin around it.
const RING_MARGIN = 8;

for (const scheme of ['light', 'dark'] as const) {
  for (const [name, width] of Object.entries(WIDTHS)) {
    test.describe(`kit, ${scheme}, ${name}`, () => {
      test.use({ colorScheme: scheme });

      test('matches its screenshots', async ({ page }) => {
        await openKit(page, width);
        // The first Tab lands on the first Button, so the page baseline holds the keyboard focus outline.
        await page.keyboard.press('Tab');
        await expect(page.getByTestId('kit-button-primary')).toBeFocused();
        await expect(page).toHaveScreenshot(`kit-${scheme}-${name}.png`);
        await openOverlay(page, 'kit-open-sheet');
        await expect(page).toHaveScreenshot(`kit-sheet-${scheme}-${name}.png`);
        await closeOverlay(page);
        await openOverlay(page, 'kit-open-menu');
        await expect(page).toHaveScreenshot(`kit-menu-${scheme}-${name}.png`);
        await closeOverlay(page);
        // The Dialog takes focus on its first action, and gives it back to its trigger when Escape closes it.
        await openOverlay(page, 'kit-open-dialog');
        await expect(
          page.getByRole('button', { name: 'Cancel' }),
        ).toBeFocused();
        await expect(page).toHaveScreenshot(`kit-dialog-${scheme}-${name}.png`);
        await closeOverlay(page);
        await expect(page.getByTestId('kit-open-dialog')).toBeFocused();
        await openOverlay(page, 'kit-date');
        await expect(page).toHaveScreenshot(`kit-date-${scheme}-${name}.png`);
        await closeOverlay(page);
        // The time list opens in place, under its field.
        await page.getByTestId('kit-time').click();
        await expect(page.getByRole('listbox')).toBeVisible();
        await expect(page).toHaveScreenshot(`kit-time-${scheme}-${name}.png`);
        await page.getByTestId('kit-time').click();
        // The save error pattern: the switch's save fails, so a Toast floats at the top and Not saved stays.
        await page.getByTestId('kit-autosave').click();
        await expect(
          page.getByRole('alert').filter({ hasText: 'you are offline' }),
        ).toHaveCount(2);
        await expect(page).toHaveScreenshot(`kit-toast-${scheme}-${name}.png`);
      });

      // A control draws its ring the same at either width, so the clipped ring shots are taken at desktop only.
      if (name === 'desktop')
        test("shows each control's focus ring", async ({ page }) => {
          await openKit(page, width);
          // A Tab first, so the browser treats later focus as keyboard focus and :focus-visible matches.
          await page.keyboard.press('Tab');
          for (const [control, locate] of Object.entries(FOCUSABLE)) {
            const target = locate(page);
            await target.focus();
            await expect(target).toBeFocused();
            const box = await target.boundingBox();
            if (!box) throw new Error(`${control} has no box`);
            await expect(page).toHaveScreenshot(
              `kit-focus-${control}-${scheme}-${name}.png`,
              {
                clip: {
                  x: box.x - RING_MARGIN,
                  y: box.y - RING_MARGIN,
                  width: box.width + 2 * RING_MARGIN,
                  height: box.height + 2 * RING_MARGIN,
                },
              },
            );
          }
        });

      // The growth is the browser's (CSS field-sizing), so only a real browser shows it, at either width alike.
      if (name === 'desktop')
        test('grows the text box with its text, and shrinks it back', async ({
          page,
        }) => {
          await openKit(page, width);
          const notes = page.getByTestId('kit-notes');
          const height = async () => (await notes.boundingBox())?.height ?? 0;
          await notes.fill('');
          const least = await height();
          await notes.fill('one\ntwo\nthree\nfour\nfive\nsix');
          const grown = await height();
          expect(grown).toBeGreaterThan(least);
          await notes.fill(Array(30).fill('line').join('\n'));
          expect(await height()).toBe(220);
          await notes.fill('');
          expect(await height()).toBe(least);
        });

      test('has no accessibility violations', async ({ page }) => {
        // Four axe passes over the full-height page run past the default 30 s timeout.
        test.slow();
        await openKit(page, width);
        expect(await violations(page)).toEqual([]);
        await openOverlay(page, 'kit-open-sheet');
        expect(await violations(page)).toEqual([]);
        await closeOverlay(page);
        await openOverlay(page, 'kit-open-menu');
        expect(await violations(page)).toEqual([]);
        await closeOverlay(page);
        await openOverlay(page, 'kit-open-dialog');
        expect(await violations(page)).toEqual([]);
        await closeOverlay(page);
        await openOverlay(page, 'kit-date');
        expect(await violations(page)).toEqual([]);
        await closeOverlay(page);
        await page.getByTestId('kit-time').click();
        await expect(page.getByRole('listbox')).toBeVisible();
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}
