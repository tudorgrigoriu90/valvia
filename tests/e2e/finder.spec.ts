import { expect, test } from '@playwright/test';

const catalogue = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';

test.use({ serviceWorkers: 'block' });

test('finder routes to an exact visit, restores results and never persists free text', async ({ page }) => {
  await page.goto(catalogue);
  const input = page.locator('[data-finder-query]');
  await input.fill('Magna Ease 23');
  const results = page.locator('[data-finder-results]');
  await expect(results.locator('a[data-finder-link*="#size-23-"]')).toHaveCount(3);
  const mayr = results.locator('a[href$="#size-23-mayr-2021-discharge"]');
  await expect(mayr).toContainText('Discharge');
  await mayr.click();
  await expect(page).toHaveURL(/#size-23-mayr-2021-discharge$/);
  await expect(page.locator('#size-23-mayr-2021-discharge')).toHaveAttribute('data-row-highlight', '');
  await expect(page.locator('[data-row-description]')).toContainText('Selected row: 23 mm');
  await expect(page.locator('[data-row-copy]')).toBeVisible();
  await expect(page.locator('article')).toContainText('Participant-level overlap is unknown');
  await page.locator('[data-row-back]').click();
  await expect(page).toHaveURL(new RegExp(catalogue + '$'));
  await expect(results.locator('a[data-finder-link*="#size-23-"]')).toHaveCount(3);
  expect(await page.evaluate(() => JSON.stringify(history.state))).not.toContain('Magna Ease 23');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Magna Ease 23');
});

test('finder distinguishes exact position, missing size and conflicting dropdown', async ({ page }) => {
  await page.goto(catalogue);
  const input = page.locator('[data-finder-query]');
  const results = page.locator('[data-finder-results]');
  await input.fill('mitral Mosaic 25 mm');
  await expect(results.locator('a[href$="#size-25"]')).toHaveCount(1);
  await expect(results.locator('a[href$="#size-25"]')).toHaveAttribute(
    'href',
    /mitral\/bioprosthetic\/medtronic\/mosaic\/#size-25$/,
  );
  await input.fill('Magna Ease 22');
  await expect(results).toContainText('No exact 22 mm row');
  await expect(results.locator('a[href*="#size-"]')).toHaveCount(0);
  await input.fill('Magna Ease 23');
  await page.locator('[data-finder-size]').selectOption('25');
  await expect(page.locator('[data-finder-status]')).toContainText('disagree');
  await expect(results.locator('a')).toHaveCount(0);
});

test('finder respects adult applicability and recovers after index failure', async ({ page }) => {
  await page.route('**/finder-index/*.json', (route) => route.abort());
  await page.goto(catalogue);
  const input = page.locator('[data-finder-query]');
  await input.fill('Mosaic 25');
  await expect(page.locator('[data-finder-status]')).toContainText('could not load');
  await page.unroute('**/finder-index/*.json');
  await page.locator('[data-finder-retry]').click();
  await expect(page.locator('[data-finder-results] a[href$="#size-25"]')).toHaveCount(3);
  await page.locator('[data-category-choice="paediatric"]').click();
  await expect(input).toBeHidden();
  await expect(page.locator('[data-finder-results] a')).toHaveCount(0);
});
