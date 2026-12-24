import { expect, test } from '@playwright/test';
const adult = 'chamber-size-and-function/left-ventricle/lv-dimensions-and-volumes/';
test('adult row, acquisition note and Atlas reach same method chooser in one activation', async ({ page }) => {
  for (const [url, selector] of [
    [adult + '#p-lvedd', '#p-lvedd [data-paediatric-lv-link]'],
    [adult + '#lv-acquisition-context', '#lv-acquisition-context [data-paediatric-lv-link]'],
    ['measurement-atlas/lvedd-2d-plax-adult/', '[data-atlas-page] [data-paediatric-lv-link]'],
  ] as const) {
    await page.goto(url);
    const link = page.locator(selector);
    await expect(link).toHaveCount(1);
    await link.focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/lv-dimensions-and-z-scores\/#lvedd-method$/);
    await expect(page.getByRole('navigation', { name: 'Choose paediatric LV measurement method' })).toBeVisible();
    await expect(
      page.locator('article input[name=weight],article input[name=height],article input[name=bsa]'),
    ).toHaveCount(0);
    await page.getByRole('link', { name: 'Return to adult LVEDD' }).click();
    await expect(page).toHaveURL(/#p-lvedd$/);
  }
});
test('explicit child scope hides adult table and offers child method chooser', async ({ page }) => {
  await page.goto(adult + '?section=normal-values-2d&age=paediatric#p-lvedd');
  await expect(page.locator('#normal-values-2d .grading-table')).toBeHidden();
  await page.locator('[data-paediatric-lv-recovery] [data-paediatric-lv-link]').click();
  await expect(page).toHaveURL(/#lvedd-method$/);
  await page.getByRole('link', { name: '2D PSAX · PHN 2017' }).click();
  await expect(page.locator('#phn-lvedd')).toContainText('native cm');
});
