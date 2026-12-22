import { expect, test } from '@playwright/test';

test('SME #18 and #29 move the relevant content and retain the prior URLs', async ({ page }) => {
  await page.goto('chamber-size-and-function/');
  await expect(page.getByRole('link', { name: /Contrast echocardiography/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Aortic root & ascending aorta/ })).toHaveCount(0);
  await page.goto('stress-echocardiography/contrast-echocardiography/');
  await expect(page).toHaveURL(/chamber-size-and-function\/contrast-echocardiography\/$/);
  await expect(page.locator('#agent-safety')).toBeVisible();
  await page.goto('chamber-size-and-function/aortic-root-and-ascending-aorta/');
  await expect(page).toHaveURL(/aortic-disease\/normal-aortic-dimensions\/$/);
});

test('SME #25 separates current PLAX reference ranges from historical severity bands', async ({ page }) => {
  await page.goto('chamber-size-and-function/left-atrium/');
  await expect(page.locator('#la-ap-diameter-normal')).toBeVisible();
  await expect(page.locator('#la-ap-diameter-normal')).toContainText('2.7–3.8');
  await expect(page.locator('#la-ap-diameter-method')).toContainText('volume remains preferred');
  const historical = page.locator('#la-ap-diameter-historical-grading');
  await historical.getByText('Previous recommendations', { exact: false }).click();
  await expect(historical).toContainText('Moderately abnormal · Male');
  await expect(historical).toContainText('5.2 cm');
  await expect(historical).toContainText('overlaps at exactly');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('SME prior approvals are not retained after the C11 clinical acquisition updates', async ({ page }) => {
  await page.goto('chamber-size-and-function/left-ventricle/lv-dimensions-and-volumes/');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await expect(page.locator('#lv-acquisition-context')).toBeVisible();
  await expect(page.locator('#method')).toHaveCount(0);
  await page.goto('chamber-size-and-function/left-ventricle/lv-wall-thickness-mass-and-geometry/');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});
