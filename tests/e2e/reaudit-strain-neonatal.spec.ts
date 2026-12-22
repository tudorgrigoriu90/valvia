import { expect, test } from '@playwright/test';

test('B10 quality gates remain visible at direct GLS and apical-sparing links, including print', async ({ page }) => {
  await page.goto('chamber-size-and-function/myocardial-deformation/#lv-gls');
  await expect(page.locator('#lv-gls')).toContainText('more than three segments are uninterpretable');
  await expect(page.locator('#lv-strain-quality')).toContainText('for example four');
  await expect(page.locator('#lv-strain-quality')).toContainText(
    'Three failed segments do not automatically invalidate or validate',
  );
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#lv-gls')).toBeVisible();
  await expect(page.locator('#lv-strain-quality')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.goto('cardiomyopathies-and-heart-failure/restrictive-cardiomyopathy-and-amyloidosis/#apical-sparing');
  await expect(page.locator('#apical-sparing')).toContainText('foreshortened apex');
  await expect(page.locator('#apical-pattern-quality')).toContainText('distort the relative apical-sparing ratio');
  await page.goto('cardio-oncology/ctrcd-definitions/#strain-surveillance');
  await expect(page.locator('#strain-surveillance')).toContainText(
    'preclude reporting LVGLS and interpreting relative change',
  );
  await expect(page.locator('#serial-strain-quality')).toContainText(
    'do not calculate or apply a relative-change criterion',
  );
});

test('B17 shows the neonatal Doppler acquisition warning and corrected boundary example', async ({ page }) => {
  await page.goto('paediatric-echocardiography/neonatal-targeted-echocardiography/#normal-values');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('#normal-values')).toContainText('Dimensionless Doppler surrogate');
  await expect(page.locator('#normal-values')).toContainText('withhold both ratio interpretations');
  await expect(page.locator('#neonatal-paat-rvet-method')).toContainText('PAAT 50 ms and RVET 200 ms');
  await expect(page.locator('#neonatal-paat-rvet-method')).toContainText('PAAT/RVET = 0.25 and RVET/PAAT = 4.0');
  await expect(page.locator('#neonatal-paat-rvet-method')).toContainText('not invasively measured indexed PVR');
});

test('B18 paediatric EF and GLS decimal gaps are visible alongside the unchanged grade table', async ({ page }) => {
  await page.goto('cardio-oncology/ctrcd-definitions/#children-lv-function');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('#children-lv-function')).toContainText('54.5%');
  await expect(page.locator('#children-lv-function')).toContainText('−17.5%');
  await expect(page.locator('#paediatric-lv-precision')).toContainText('cannot be assigned a unique grade');
  await expect(page.locator('#paediatric-lv-precision')).toContainText('avoid rounding into a grade');
  await expect(page.locator('#paediatric-lv-precision')).toContainText('multidisciplinary cardio-oncology team');
});
