import { expect, test } from '@playwright/test';

test('A15 and A16 retain complications in the direct perioperative and arterial-switch pages', async ({ page }) => {
  await page.goto('cardiomyopathies-and-heart-failure/left-ventricular-assist-devices/#pre-implant');
  await expect(page.locator('#peri-implant-shunt')).toContainText('negative preimplantation study does not exclude');
  await expect(page.locator('#peri-implant-shunt')).toContainText('Unexplained hypoxaemia after LVAD activation');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await page.goto('congenital-heart-disease-paediatric-and-adult/transposition/#after-arterial-switch');
  await expect(page.locator('#after-arterial-switch')).toContainText(
    'Normal branch velocities alone do not exclude coronary',
  );
  await expect(page.locator('#arterial-switch-surveillance')).toContainText(
    'New regional LV dysfunction despite normal branch PA velocities',
  );
  await expect(page.locator('#arterial-switch-multimodality')).toContainText(
    'CT can resolve the anatomy and course of transferred coronary arteries',
  );
});

test('A17 and A19 preserve source-based interpretation limitations', async ({ page }) => {
  await page.goto(
    'cardiomyopathies-and-heart-failure/hypertrophic-cardiomyopathy/hcm-sudden-death-risk-markers/#esc-other-markers',
  );
  await expect(page.locator('#esc-other-markers')).toContainText('not a primary-prevention ICD indication');
  await expect(page.locator('#exercise-bp-risk-limitations')).toContainText(
    'Evidence does not establish an increased SCD risk from this sign in children',
  );
  await page.goto('cardiomyopathies-and-heart-failure/genetic-cardiomyopathies-multimodality/#fabry');
  await expect(page.locator('#fabry')).toContainText('pseudonormalisation');
  await expect(page.locator('#fabry')).toContainText(
    'locally normal T1 in a segment with basal inferolateral late gadolinium enhancement does not exclude Fabry disease',
  );
});

test('A18 and A21 display iASD escalation and nonexclusive M-TEER source boundaries', async ({ page }) => {
  await page.goto('transoesophageal-echocardiography/tee-guidance-of-mitral-teer/#anatomic-suitability');
  await expect(page.locator('#anatomic-suitability')).toContainText('overlap at exactly 3.5 cm²');
  await expect(page.locator('#anatomic-suitability')).toContainText('overlap at exactly 8 mm');
  await expect(page.locator('#morphology-by-mechanism')).toContainText('exactly 10 mm fits neither printed band');
  await expect(page.locator('#iatrogenic-atrial-septal-defect')).toContainText('routine closure is not recommended');
  await expect(page.locator('#iatrogenic-atrial-septal-defect')).toContainText('immediate procedural-team assessment');
  await page.goto(
    'transoesophageal-echocardiography/tee-after-transcatheter-interventions/#iatrogenic-atrial-septal-defect',
  );
  await expect(page.locator('#iatrogenic-atrial-septal-defect')).toContainText(
    'small, uncomplicated left-to-right shunt',
  );
  await expect(page.locator('#iatrogenic-atrial-septal-defect')).toContainText('especially with new hypoxaemia');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});
