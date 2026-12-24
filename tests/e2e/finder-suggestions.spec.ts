import { expect, test } from '@playwright/test';
const CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';
test('dedicated finder discovers partial names without selecting, then preserves exact size and model', async ({
  page,
}) => {
  await page.goto(CATALOGUE);
  const input = page.locator('[data-finder-query]');
  const list = page.locator('#finder-suggestions');
  await input.fill('m');
  await expect(list).toBeHidden();
  await input.fill('mag');
  await expect(list.getByRole('option', { name: /Magna 3000TFX/ })).toBeVisible();
  await expect(list.getByRole('option', { name: /Magna Ease 3300TFX/ })).toBeVisible();
  await expect(input).not.toHaveAttribute('aria-activedescendant', /.+/);
  await input.fill('magna e');
  await expect(list.getByRole('option')).toHaveCount(1);
  await page.locator('[data-finder-size]').selectOption('23');
  await input.press('ArrowDown');
  await input.press('Enter');
  await expect(page.locator('[data-finder-results] a[href*="#size-23-"]')).toHaveCount(3);
  await expect(page.locator('[data-finder-size]')).toHaveValue('23');
  await input.fill('Magna Ease 22');
  await expect(list).toBeHidden();
  await expect(page.locator('[data-finder-status]')).toContainText('disagree');
});
test('global suggestions work on Home and interiors, keyboard selection never navigates on partial text alone', async ({
  page,
}) => {
  for (const path of ['./', 'chamber-size-and-function/left-ventricle/']) {
    await page.goto(path);
    const query = page.locator('[data-search] input');
    const list = page.locator('#search-suggestions');
    await query.fill('ce magna ea');
    await expect(list.getByRole('option', { name: /Magna Ease/ })).toBeVisible();
    await expect(list.locator('mark')).toContainText(/magna ea/i);
    await query.press('Escape');
    await expect(list).toBeHidden();
    await query.fill('Magna Ease 23');
    await expect(list.getByRole('option')).toHaveCount(1);
    await query.press('ArrowDown');
    await query.press('Enter');
    await expect(page).toHaveURL(/magna-ease-3300tfx\/\?size=23$/);
    await expect(page.locator('[data-model-size-status]')).toContainText('Exact 23 mm: 3 rows');
    await expect(page.locator('.catalogue-table tr[id]:visible')).toHaveCount(3);
  }
});
test('ordinary clinical search remains available and stale suggestions disappear', async ({ page }) => {
  await page.goto('./');
  const query = page.locator('[data-search] input');
  await query.fill('sap');
  await expect(page.locator('#search-suggestions [role=option]')).not.toHaveCount(0);
  await query.fill('AS');
  await expect(page.locator('#search-suggestions')).toBeHidden();
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await query.fill('');
  await expect(page.locator('#search-suggestions')).toBeHidden();
});
