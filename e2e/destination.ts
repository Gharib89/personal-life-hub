import type { Page } from '@playwright/test';

// Opens a Destination from whichever navigation the width shows: the top bar's links from 768 px, the bottom
// tab bar below it.
export async function openDestination(page: Page, key: string): Promise<void> {
  await page
    .getByTestId(`nav-${key}`)
    .or(page.getByTestId(`tab-${key}`))
    .click();
}
