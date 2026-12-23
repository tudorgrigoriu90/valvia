import { expect, test } from '@playwright/test';

test('C08 HCM model eligibility and non-exercise gradient caveat at direct URLs', async ({ page }) => {
  await page.goto(
    'cardiomyopathies-and-heart-failure/hypertrophic-cardiomyopathy/hcm-sudden-death-risk-markers/#esc-other-markers',
  );
  const eligibility = page.locator('#scd-model-eligibility');
  await expect(eligibility).toContainText('15-year-old requires paediatric risk assessment');
  await expect(eligibility).toContainText('16-year-old uses HCM Risk-SCD');
  await expect(eligibility).toContainText('Fabry disease');
  await expect(eligibility).toContainText('do not enter a gradient obtained only during exercise');
  await page.goto(
    'cardiomyopathies-and-heart-failure/hypertrophic-cardiomyopathy/hcm-lvot-obstruction/#esc-lvoto-protocol',
  );
  await expect(page.locator('#scd-gradient-limitation')).toContainText('Exercise testing remains useful');
  await expect(page.locator('#esc-lvoto-protocol')).toContainText('not inputs to HCM Risk-SCD or HCM Risk-Kids');
  await page.goto('paediatric-echocardiography/paediatric-cardiomyopathies/#scd-model-eligibility');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('#scd-model-eligibility')).toBeVisible();
  await expect(page.locator('#scd-model-eligibility')).toContainText('16-year-old uses HCM Risk-SCD');
});

test('C11 LV serial comparison caveats and RA method labels appear in clinically reviewed reference pages', async ({
  page,
}) => {
  for (const [slug, anchor] of [
    ['lv-dimensions-and-volumes', 'normal-values-2d'],
    ['lv-global-systolic-function', 'lvef-grading'],
  ] as const) {
    await page.goto(`chamber-size-and-function/left-ventricle/${slug}/#${anchor}`);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
    await expect(page.locator('#lv-acquisition-context')).toContainText('enhanced, complete views');
    await expect(page.locator('#lv-acquisition-context')).toContainText('establish comparability');
    await expect(page.locator(`#${anchor}`)).toContainText('unenhanced reference datasets');
    await expect(page.getByRole('link', { name: /Contrast echocardiography/ }).last()).toBeVisible();
  }
  await page.goto('chamber-size-and-function/right-atrium/#ra-size-grading');
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
  await expect(page.locator('#ra-acquisition-context')).toContainText(
    '31 mL/m² is mildly enlarged by the disk method but normal by the area-length method',
  );
  const grading = page.locator('#ra-size-grading');
  const disk = grading.getByRole('row', { name: /RAVi \(disks\)/ });
  const area = grading.getByRole('row', { name: /RAVi \(area-length\)/ });
  await expect(disk).toContainText('30–36');
  await expect(area).toContainText('33');
  await expect(grading).toContainText('3D RA end-systolic volume (maximum)');
  await expect(grading).toContainText('3D RA end-diastolic volume (minimum)');
});

test('C13 branch PA perfusion and C14 repair surveillance remain distinct from routine schedules', async ({ page }) => {
  await page.goto('congenital-heart-disease-paediatric-and-adult/repaired-tetralogy-of-fallot/#surveillance');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  const perfusion = page.locator('#differential-pulmonary-flow');
  await expect(perfusion).toContainText('12-year-old with RVEDVi 130 mL/m²');
  await expect(perfusion).toContainText('z score of −3 warrants targeted perfusion assessment');
  await expect(perfusion).toContainText('not stand-alone indications for pulmonary valve replacement');
  await expect(page.locator('#complementary-imaging')).toContainText('lung perfusion scintigraphy');
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await page.goto('congenital-heart-disease-paediatric-and-adult/coarctation-of-the-aorta/#coarctation-points');
  await expect(page.locator('#mild-unrepaired-surveillance')).toContainText('annual TTE and CT or MRI every 3–5 years');
  const post = page.locator('#postoperative-coarctation-surveillance');
  await expect(post).toContainText('solely on a modest Doppler gradient');
  await expect(post).toContainText('CT or MRI is needed to evaluate a repair site');
  await expect(post).toContainText('not a universal postoperative interval');
});
