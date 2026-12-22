import { expect, test } from '@playwright/test';

test('C01 cross-population search result cannot expose an adult intervention pathway', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('searchbox', { name: 'Search' }).fill('Primary MR intervention thresholds');
  await search.getByRole('link', { name: /Primary MR: intervention thresholds/ }).click();
  await page.locator('#algorithm [data-age-notice]').waitFor({ state: 'visible' });
  await expect(page.locator('#algorithm figure')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-age-group', 'paediatric');
});
test('C01 model size deep link does not present an unvalidated paediatric reference table', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('searchbox', { name: 'Search' }).fill('SAPIEN 3 26');
  await search
    .getByRole('link', { name: /^SAPIEN 3/ })
    .first()
    .click();
  await expect(page).toHaveURL(/#size-26$/);
  await expect(page.locator('tr#size-26')).toBeHidden();
  await expect(page.locator('[data-age-notice]')).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('tr#size-26')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.locator('[data-age-notice]').getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(page.locator('tr#size-26')).toBeVisible();
  await expect(page.locator('tr#size-26')).toBeInViewport();
});
