import { expect, test } from '@playwright/test';
import { collectErrors, openApp } from './helpers';

test('app loads clean', async ({ page, context }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  expect(errors).toEqual([]);

  // Offline: the service worker serves the app from its cache.
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Log', level: 2 })).toBeVisible();
});
