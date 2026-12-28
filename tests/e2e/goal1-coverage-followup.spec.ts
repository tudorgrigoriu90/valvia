import { downloadOffline } from './offline-helper';
import { expect, test } from '@playwright/test';
const coverage = [
  ['paediatric-echocardiography', 'Partial coverage'],
  ['congenital-heart-disease-paediatric-and-adult', undefined],
  ['adult-congenital-heart-disease', 'Partial coverage'],
] as const;
test('coverage badges agree between References and root headers', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-home-section=references] summary').click();
  for (const [id, label] of coverage) {
    const card = page.locator('#home-root-' + id);
    await expect(card).toHaveCount(1);
    if (label) await expect(card.locator('[data-coverage-badge]')).toHaveText(label);
    else await expect(card.locator('[data-coverage-badge]')).toHaveCount(0);
    await card.focus();
    await page.keyboard.press('Enter');
    if (label) await expect(page.locator('.page-head [data-coverage-badge]')).toHaveText(label);
    else await expect(page.locator('.page-head [data-coverage-badge]')).toHaveCount(0);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await page.goBack();
    await expect(card).toBeVisible();
  }
});
test('390px at 200% text and cached navigation retain badges and exact chooser', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await downloadOffline(page);
  await page.goto('./');
  await page.locator('[data-home-section=references] summary').click();
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
  await expect(page.locator('#home-root-adult-congenital-heart-disease [data-coverage-badge]')).toBeVisible();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, {}, { timeout: 60_000 });
  await context.setOffline(true);
  try {
    await page.goto('paediatric-echocardiography/lv-dimensions-and-z-scores/#lvedd-method');
    await page.getByRole('link', { name: '2D PSAX · PHN 2017' }).click();
    await expect(page.locator('#phn-lvedd')).toBeVisible();
    await page.goto('adult-congenital-heart-disease/');
    await expect(page.locator('.page-head [data-coverage-badge]')).toHaveText('Partial coverage');
  } finally {
    await context.setOffline(false);
  }
});
