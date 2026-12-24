import { expect, test } from '@playwright/test';
test('adult intervention search clearly names scope and navigates to labelled pathway', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('combobox', { name: 'Search' }).fill('Primary MR intervention thresholds');
  const result = search.getByRole('link', { name: /Primary MR: intervention thresholds/ }).first();
  await expect(result).toContainText('Adults only');
  await result.click();
  await expect(page.locator('#algorithm [data-scope-label]')).toHaveText('Adults');
  await expect(page.locator('#algorithm figure')).toBeVisible();
});
test('adult model exact size is reachable and labelled, including print', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('combobox', { name: 'Search' }).fill('SAPIEN 3 26');
  const result = search.getByRole('link', { name: /^SAPIEN 3/ }).first();
  await expect(result).toContainText('Adults');
  await result.click();
  await expect(page).toHaveURL(/#size-26$/);
  await expect(page.locator('tr#size-26')).toBeVisible();
  await expect(page.locator('#model-reference-values [data-scope-label]')).toContainText('Adults');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('tr#size-26')).toBeVisible();
});
