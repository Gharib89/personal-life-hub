import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

// The kit page (/kit, development builds only) shows every core/ui component in its variants and states. Its
// screenshots are the visual baseline: a change to one is made on purpose, and the PR that makes it says why.
// Update them with `pnpm e2e kit.spec --update-snapshots`.

const WIDTHS = { phone: 390, desktop: 1280 } as const;

// The page scrolls inside react-native-web's ScrollView, not the document, so a full-page screenshot would hold
// only the viewport: the viewport grows to the kit's height instead.
async function openKit(page: Page, width: number) {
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
      });

      test('has no accessibility violations', async ({ page }) => {
        // Three axe passes over the full-height page run close to the default 30 s timeout.
        test.slow();
        await openKit(page, width);
        expect(await violations(page)).toEqual([]);
        await openOverlay(page, 'kit-open-sheet');
        expect(await violations(page)).toEqual([]);
        await closeOverlay(page);
        await openOverlay(page, 'kit-open-menu');
        expect(await violations(page)).toEqual([]);
      });
    });
  }
}
