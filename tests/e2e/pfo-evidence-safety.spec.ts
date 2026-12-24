import { expect, test } from '@playwright/test';
test('withdrawn child PFO thresholds do not expose adult evidence', async ({ page }) => {
  await page.goto(
    'congenital-heart-disease-paediatric-and-adult/patent-foramen-ovale/?section=asa&age=paediatric#asa--atrial-septal-excursion--2',
  );
  await expect(page.locator('.anchor-recovery')).toContainText('Paediatric numerical criteria are unavailable');
  await expect(page.locator('[data-retired-adult-evidence]')).not.toHaveAttribute('open', '');
  await expect(page.locator('#asa .threshold-list')).toHaveCount(0);
  await page.getByRole('button', { name: 'View adult evidence' }).click();
  await expect(page.locator('[data-retired-adult-evidence]')).toContainText('10 mm');
  await expect(page.locator('[data-retired-adult-evidence]')).toContainText('15 mm');
});
