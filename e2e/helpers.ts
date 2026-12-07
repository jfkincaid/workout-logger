import { expect, type Locator, type Page } from '@playwright/test';

/** Open the app and wait until the Log screen shows. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Log', level: 2 })).toBeVisible();
}

export function tabBar(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Main' });
}

export async function goToTab(page: Page, name: string): Promise<void> {
  await tabBar(page).getByRole('link', { name }).click();
  await expect(tabBar(page).getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
}

/** Start an empty workout and add the first exercise found by typing `search`. */
export async function startWorkoutWith(page: Page, search: string): Promise<void> {
  await page.getByRole('button', { name: 'Start empty workout' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  await page.getByRole('searchbox', { name: 'Search exercises' }).fill(search);
  await page.getByRole('list', { name: 'Exercises' }).getByRole('button').first().click();
}

/** Watch for console errors and uncaught page errors from now on. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}
