import { expect, test } from '@playwright/test';

test('V14 and V19 genetic summary does not conflate diagnostic imaging, genotype or VUS', async ({ page }) => {
  const genotype = 'cardiomyopathies-and-heart-failure/genetic-cardiomyopathies-multimodality/';
  await page.goto(genotype + '#attrv');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await expect(page.locator('#attrv')).toContainText('grade 2–3 myocardial bone-tracer uptake');
  await expect(page.locator('#attrv')).toContainText('confirmed by SPECT');
  await expect(page.locator('#attrv-examples')).toContainText('grade 2 uptake without SPECT does not establish ATTR');
  await expect(page.locator('#attrv-examples')).toContainText('with a monoclonal band requires assessment for AL');
  await expect(page.locator('#attrv-examples')).toContainText(
    'cannot yet be labelled hereditary ATTR when genotype is unknown',
  );
  await page.goto(genotype + '#hcm');
  await expect(page.locator('#hcm')).toContainText('pathogenic or likely pathogenic variant');
  await expect(page.locator('#hcm')).toContainText('only a VUS remains unresolved');
  await expect(page.locator('#hcm')).toContainText(
    'appropriate adult first-degree relative meets the family thickness criterion',
  );
  await page.goto(
    'cardiomyopathies-and-heart-failure/hypertrophic-cardiomyopathy/hcm-diagnostic-wall-thickness/#esc-criteria',
  );
  await expect(page.locator('#esc-criteria')).toContainText(
    'a variant of uncertain significance (VUS) cannot establish a genetic diagnosis',
  );
});

test('V18 separate exercise >50 and general HCM comparators remain explicit at standalone stress entry', async ({
  page,
}) => {
  await page.goto('stress-echocardiography/stress-echo-in-cardiomyopathies-and-heart-failure/#cut-offs');
  await expect(page.locator('#cut-offs')).toContainText('not the definition of LVOTO in HCM');
  const context = page.locator('#hcm-gradient-context');
  await expect(context).toContainText('≥30 mmHg defines obstruction');
  await expect(context).toContainText('≥50 mmHg at rest or with physiological provocation');
  await expect(context).toContainText('29 is below');
  await expect(context).toContainText('30 and 49 meet the definition');
  await expect(context).toContainText('50 meets the ESC threshold');
  await expect(context).toContainText('51 exceeds both');
  await expect(context).toContainText('No gradient by itself mandates septal reduction');
  await expect(context).toContainText('Dobutamine is not advised');
  await expect(context).toContainText('HCM Risk-SCD or HCM Risk-Kids');
});

test('V26 separate current adult CTRCD classification, legacy EF and strain guidance; Children hides adult criteria', async ({
  page,
}) => {
  await page.goto('cardio-oncology/ctrcd-definitions/#coverage');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await expect(page.locator('#esc-ctrcd-asymptomatic')).toContainText('LVEF falls by ≥10 percentage points');
  await expect(page.locator('#esc-ctrcd-biomarkers')).toContainText('BNP ≥35 pg/mL, NT-proBNP ≥125 pg/mL');
  await expect(page.locator('#esc-ctrcd-symptomatic')).toContainText('not EF alone');
  const examples = page.locator('#esc-ctrcd-boundaries');
  await expect(examples).toContainText('LVEF 58% to 48% is exactly 10 percentage points');
  await expect(examples).toContainText('GLS −20% to −17.4% is a 13% relative deterioration');
  await expect(examples).toContainText('GLS −20% to −16.8%, the 16% relative deterioration');
  await expect(examples).toContainText('do not establish an indication to interrupt cancer therapy');
  await expect(page.locator('#ctrcd-2014')).toContainText('historical CTRCD definition');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  for (const id of [
    'esc-ctrcd-asymptomatic',
    'esc-ctrcd-biomarkers',
    'esc-ctrcd-symptomatic',
    'esc-ctrcd-boundaries',
  ]) {
    await expect(page.locator('#' + id + ' .note')).toBeHidden();
  }
  await expect(page.locator('#children-lv-function .grading-table')).toBeVisible();
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await expect(page.locator('#esc-ctrcd-asymptomatic .note')).toBeVisible();
});
