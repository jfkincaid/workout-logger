import { expect, test } from '@playwright/test';
import { collectErrors, goToTab, openApp, startWorkoutWith } from './helpers';

test('log a workout', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await startWorkoutWith(page, 'bench');

  const card = page.getByRole('region').filter({ has: page.getByRole('heading', { level: 3 }) });
  const exerciseName = (await card.getByRole('heading', { level: 3 }).innerText()).trim();

  // A warm-up set, then a working set.
  await card.getByRole('textbox', { name: 'Weight' }).fill('40');
  await card.getByRole('textbox', { name: 'Reps' }).fill('10');
  await card.getByRole('button', { name: 'Warm-up' }).click();
  await card.getByRole('button', { name: 'Log set' }).click();
  await expect(card.getByRole('list').getByRole('listitem')).toHaveCount(1);

  await card.getByRole('textbox', { name: 'Weight' }).fill('60');
  await card.getByRole('textbox', { name: 'Reps' }).fill('8');
  await card
    .getByRole('group', { name: 'Reps in reserve' })
    .getByRole('button', { name: '2' })
    .click();
  await card.getByRole('button', { name: 'Log set' }).click();
  await expect(card.getByRole('list').getByRole('listitem')).toHaveCount(2);

  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).last().click();
  await page.getByRole('button', { name: '7 Very hard' }).click();
  await expect(page.getByRole('button', { name: 'New workout' })).toBeVisible();

  // History lists it and opens it.
  await goToTab(page, 'History');
  const row = page.getByRole('link', { name: /1 exercise · 1 set/ });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByRole('heading', { name: exerciseName })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Effort, 7 Very hard' })).toBeVisible();
  await expect(page.locator('main')).toContainText('40');
  await expect(page.locator('main')).toContainText('60');

  // Calendar shows today with a workout.
  await goToTab(page, 'Calendar');
  await expect(page.getByRole('gridcell', { name: /, workout$/ })).toHaveCount(1);

  expect(errors).toEqual([]);
});

test('time a cardio piece', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await startWorkoutWith(page, 'Walk (Treadmill)');

  const card = page.getByRole('region', { name: 'Walk (Treadmill)' });
  await card.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(card.getByRole('timer')).toHaveText('0:02');
  await card.getByRole('button', { name: 'Stop', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Edit interval' });
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  const logged = card.getByRole('list', { name: 'Logged time' }).getByRole('listitem');
  await expect(logged).toHaveCount(1);
  await expect(logged).toContainText(/0:0[2-9].* timed/);

  expect(errors).toEqual([]);
});

test('log a cardio workout', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await startWorkoutWith(page, 'Walk (Treadmill)');

  const card = page.getByRole('region', { name: 'Walk (Treadmill)' });
  await card.getByRole('textbox', { name: 'Min' }).fill('20');
  await card.getByRole('textbox', { name: 'Speed' }).fill('3');
  await card.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(card.getByRole('list', { name: 'Logged time' })).toContainText('20:00 · 3.0 mph');
  await card.getByRole('button', { name: 'Done with Walk (Treadmill)' }).click();
  await expect(page.getByRole('button', { name: 'Reopen Walk (Treadmill)' })).toContainText(
    '20:00',
  );

  await page.getByRole('button', { name: 'Finish workout', exact: true }).click();
  await page.getByRole('button', { name: 'Finish', exact: true }).last().click();
  await page.getByRole('button', { name: '3 Moderate' }).click();
  await expect(page.getByRole('button', { name: 'New workout' })).toBeVisible();

  await goToTab(page, 'History');
  const row = page.getByRole('link', { name: /1 exercise/ });
  await expect(row).toBeVisible();
  await row.click();
  await expect(page.getByRole('heading', { name: 'Walk (Treadmill)' })).toBeVisible();

  expect(errors).toEqual([]);
});

test('log boxing rounds', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await startWorkoutWith(page, 'Boxing (Pads)');

  const card = page.getByRole('region', { name: 'Boxing (Pads)' });
  await expect(card.getByRole('textbox', { name: 'Min' })).toHaveValue('3');
  await expect(card.getByRole('textbox', { name: 'Sec' })).toHaveValue('00');
  await expect(card.getByRole('button', { name: 'Start' })).toHaveCount(0);
  await expect(card.getByRole('button', { name: 'Time a round' })).toBeVisible();
  await card.getByRole('textbox', { name: 'Rounds' }).fill('3');
  await card.getByRole('button', { name: 'Log', exact: true }).click();
  await expect(card.getByText('Total 3 rounds · 9:00')).toBeVisible();
  await expect(card.getByRole('textbox', { name: 'Miles' })).toHaveCount(0);
  await expect(card.getByRole('textbox', { name: 'Effort' })).toHaveCount(0);
  await card.getByRole('button', { name: 'Repeat last round' }).click();
  await expect(card.getByRole('button', { name: /^Round 4, / })).toBeVisible();

  expect(errors).toEqual([]);
});

test('filter the exercise picker', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await page.getByRole('button', { name: 'New workout' }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();

  const picker = page.getByRole('dialog', { name: 'Choose an exercise' });
  await picker.getByRole('button', { name: 'Strength' }).click();
  await picker.getByRole('button', { name: 'Equipment: any' }).click();
  await page
    .getByRole('dialog', { name: 'Equipment' })
    .getByRole('button', { name: 'Machine', exact: true })
    .click();

  // Only machine exercises: the count matches, and a barbell lift is gone.
  const rows = picker.getByRole('list', { name: 'Exercises' }).getByRole('button');
  await expect(rows.filter({ hasText: '(Barbell)' })).toHaveCount(0);
  await expect(rows.filter({ hasText: '(Machine)' }).first()).toBeAttached();
  await expect(picker.getByText(`${await rows.count()} exercises`)).toBeVisible();

  // The filters stay in view at the bottom of the list.
  await picker.evaluate((sheet) => (sheet.scrollTop = sheet.scrollHeight));
  await expect(picker.getByRole('searchbox', { name: 'Search exercises' })).toBeInViewport({
    ratio: 1,
  });
  await expect(picker.getByRole('button', { name: 'Equipment: Machine' })).toBeInViewport({
    ratio: 1,
  });

  const name = (await rows.last().innerText()).trim();
  await rows.last().click();
  await expect(page.getByRole('region', { name, exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});

test('start a workout when ready', async ({ page }) => {
  const errors = collectErrors(page);
  await openApp(page);
  await startWorkoutWith(page, 'bench');

  await expect(page.getByRole('status').filter({ hasText: 'Not started' })).toBeVisible();
  await page.getByRole('button', { name: 'Start workout', exact: true }).click();
  await expect(page.getByLabel('Elapsed time')).toHaveText(/^\d+:\d\d$/);
  await expect(page.getByRole('button', { name: 'Finish workout', exact: true })).toBeVisible();

  expect(errors).toEqual([]);
});
