import { expect, test, type Page } from '@playwright/test';
import { goToTab, openApp, startWorkoutWith, tabBar } from './helpers';

async function iconMarkup(page: Page, tab: string): Promise<string> {
  const icon = tabBar(page).getByRole('link', { name: tab }).locator('svg');
  await expect(icon).toHaveCount(1);
  return icon.innerHTML();
}

// The Calendar and History tabs once showed the "more" dots (fixed in task 36c).
test('tab icons', async ({ page }) => {
  await openApp(page);
  const names = ['Log', 'Routines', 'History', 'Calendar', 'More'];
  const markup: Record<string, string> = {};
  for (const name of names) markup[name] = await iconMarkup(page, name);
  for (const name of names) expect(markup[name]).not.toBe('');
  expect(markup['Calendar']).not.toBe(markup['More']);
  expect(markup['History']).not.toBe(markup['More']);
  expect(markup['Calendar']).not.toBe(markup['History']);
});

// The Workout menu was once drawn under the tab bar (fixed in task 33c).
test('a sheet covers the tab bar', async ({ page }) => {
  await openApp(page);
  await startWorkoutWith(page, 'bench');
  await page.getByRole('button', { name: 'Workout menu' }).click();
  const dialog = page.getByRole('dialog', { name: 'Workout' });
  await expect(dialog).toBeVisible();

  const overlay = page.locator('body > .overlay');
  await expect(overlay).toHaveCount(1);

  const coveredByOverlay = await tabBar(page).evaluate((nav) => {
    const box = nav.getBoundingClientRect();
    const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    const overlayEl = document.querySelector('body > .overlay');
    return top !== null && overlayEl !== null && overlayEl.contains(top);
  });
  expect(coveredByOverlay).toBe(true);

  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toHaveCount(0);
});

// 320 px is the narrowest iPhone width.
test('no sideways scroll at 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await openApp(page);
  const fits = async (): Promise<void> => {
    // `.app-main` hides sideways overflow, so the page alone never grows; measure it too.
    const widths = await page.evaluate(() => {
      const main = document.querySelector('.app-main');
      return {
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
        mainScroll: main === null ? -1 : main.scrollWidth,
        mainClient: main === null ? -1 : main.clientWidth,
      };
    });
    expect(widths.scroll).toBeLessThanOrEqual(widths.client);
    expect(widths.mainClient).toBeGreaterThan(0);
    expect(widths.mainScroll).toBeLessThanOrEqual(widths.mainClient);
  };

  await startWorkoutWith(page, 'bench');
  await expect(page.getByRole('heading', { level: 3 })).toBeVisible();
  await fits();
  await goToTab(page, 'History');
  await expect(page.getByRole('group', { name: 'Show' })).toBeVisible();
  await fits();
  await goToTab(page, 'Calendar');
  await expect(page.getByRole('grid')).toBeVisible();
  await fits();
  await goToTab(page, 'More');
  await page.getByRole('link', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 2 })).toBeVisible();
  await fits();
  await page.getByRole('link', { name: 'More' }).first().click();
  await page.getByRole('link', { name: 'Library' }).click();
  await expect(page.getByRole('heading', { name: 'Library', level: 2 })).toBeVisible();
  await fits();
});

test('light and dark', async ({ page }) => {
  await openApp(page);
  const background = (): Promise<string> =>
    page.evaluate(() => getComputedStyle(document.body).backgroundColor);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.getByRole('heading', { name: 'Log', level: 2 })).toBeVisible();
  const light = await background();

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.getByRole('heading', { name: 'Log', level: 2 })).toBeVisible();
  await expect.poll(background).not.toBe(light);
});

// A home screen app on iPhone could be dragged as a whole, with a grey strip under the tab bar (fixed in task 38a).
test('the frame is pinned', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 500 });
  await openApp(page);
  await startWorkoutWith(page, 'bench');
  await expect(page.getByRole('heading', { level: 3 })).toBeVisible();

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await expect(tabBar(page)).toBeVisible();

    const frame = await page.evaluate(async () => {
      const main = document.querySelector('.app-main');
      const nav = document.querySelector('nav[aria-label="Main"]');
      if (main === null || nav === null) throw new Error('app frame not found');
      window.scrollTo(0, 500);
      main.scrollTop = 300;
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return {
        position: getComputedStyle(document.body).position,
        scrollY: window.scrollY,
        navBottom: nav.getBoundingClientRect().bottom,
        innerHeight: window.innerHeight,
        mainScrollTop: main.scrollTop,
        htmlBackground: getComputedStyle(document.documentElement).backgroundColor,
        navBackground: getComputedStyle(nav).backgroundColor,
      };
    });
    expect(frame.position).toBe('fixed');
    expect(frame.scrollY).toBe(0);
    expect(Math.abs(frame.navBottom - frame.innerHeight)).toBeLessThanOrEqual(1);
    expect(frame.mainScrollTop).toBeGreaterThan(0);
    expect(frame.htmlBackground).toBe(frame.navBackground);
  }
});
