import { join } from 'node:path';
import { test } from '@playwright/test';
import type { Page } from '@playwright/test';

// Saves a PNG of the screen the page shows into SHIP_SCREENSHOTS_DIR, named `<project>-<screen>.png`, for ship
// to show in the PR body. Without the variable it does nothing, so a plain `pnpm e2e` writes no picture.
export async function shot(page: Page, screen: string): Promise<void> {
  const dir = process.env.SHIP_SCREENSHOTS_DIR;
  if (!dir) return;
  await page.screenshot({
    path: join(dir, `${test.info().project.name}-${screen}.png`),
    // CSS pixels, so a phone picture is the phone's width rather than three times it.
    scale: 'css',
  });
}
