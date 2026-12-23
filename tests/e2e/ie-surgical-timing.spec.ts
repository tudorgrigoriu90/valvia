import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const open = async (page: Page) => {
  await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#timing');
  const tree = page.locator('#timing [data-parallel-tree]');
  await expect(tree).toBeVisible();
  return tree;
};

test('requires explicit selection and sufficient assessment before surveillance', async ({ page }) => {
  const tree = await open(page);
  const none = tree.getByRole('checkbox', { name: 'None of the above' });
  await expect(none).not.toBeChecked();
  await tree.getByRole('button', { name: 'Continue' }).click();
  await expect(tree.getByRole('status')).toContainText('Select at least one');
  await none.check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const panel = tree.locator('[data-parallel-panel="other-surgical-indication"]');
  const surveillance = panel.locator('[data-dt-path] [data-dt-node="surveillance"]');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'Unsure', exact: true }).click();
  await expect(panel.locator('[data-dt-path]')).toContainText('Assessment incomplete');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(panel.locator('[data-dt-path]')).toContainText('Early PVE within six months');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'No', exact: true }).click();
  await expect(surveillance).not.toBeVisible();
  await expect(panel.locator('[data-parallel-gate-warning]')).toBeVisible();
  await tree.getByRole('button', { name: 'Confirmed native valve endocarditis (no PVE)' }).click();
  await expect(surveillance).toBeVisible();
  await expect(surveillance).toContainText('Medical management and close surveillance');
  await expect(surveillance).toContainText('Valvia adaptation');
  await expect(surveillance).not.toContainText('Class');
  await expect(page.getByRole('link', { name: /Recommendation Table 19/ })).toBeVisible();

  await tree.getByRole('checkbox', { name: 'Uncontrolled infection' }).check();
  await expect(none).not.toBeChecked();
  await expect(surveillance).toHaveCount(0);
  await expect(panel).not.toBeVisible();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const infection = tree.locator('[data-parallel-panel="local-complications"]');
  await expect(infection.locator('[data-dt-path]')).toContainText('despite cleared blood cultures');
  await infection.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(infection.locator('[data-dt-path] [data-dt-node="urgent-class-i"]')).toBeVisible();
  await tree.getByRole('button', { name: 'Start again' }).click();
  await expect(tree.locator('[data-parallel-panel]:visible')).toHaveCount(1);
  await expect(tree.locator('[data-parallel-panel="early-pve-check"]')).toBeVisible();
  await expect(tree.locator('input[type=checkbox]:checked')).toHaveCount(0);
  await expect(tree.getByRole('radio', { name: 'Unknown or assessment pending' })).toBeChecked();
  await expect(tree.getByRole('checkbox').first()).toBeFocused();
});

test('can independently follow coexisting indications and keep emergency first', async ({ page }, testInfo) => {
  const tree = await open(page);
  const hf = tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' });
  const embolism = tree.getByRole('checkbox', { name: 'High risk of embolism or established embolism' });
  await hf.focus();
  await hf.press('Space');
  await embolism.check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hfPanel = tree.locator('[data-parallel-panel="shock"]');
  const embolismPanel = tree.locator('[data-parallel-panel="emboli-despite-therapy"]');
  const hfPath = hfPanel.locator('[data-dt-path]');
  await hfPath.getByRole('button', { name: 'No', exact: true }).click();
  const tolerance = hfPath.locator('[data-dt-node="haemodynamic-tolerance"]');
  await expect(tolerance).toContainText('without symptomatic HF');
  await tolerance.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(hfPath.locator('[data-dt-node="urgent-class-i"]')).toBeVisible();
  await hfPath.locator('[data-dt-node="shock"]').getByRole('button', { name: 'Yes', exact: true }).click();
  const results = tree.locator('[data-parallel-results] > li');
  await expect(results.first()).toContainText('Emergency surgery');
  await embolismPanel.locator('[data-dt-path]').getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results).toHaveCount(2);
  await expect(results.first()).toContainText('Emergency surgery');
  await expect(results.last()).toContainText('Urgent surgery');
  await expect(results.first()).not.toContainText('Not yet clinically reviewed');
  await expect(hfPath.locator('[data-dt-node="emergency-surgery"]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ie-parallel-results.png'), fullPage: true });
  const axe = await new AxeBuilder({ page }).include('#timing').analyze();
  expect(axe.violations).toEqual([]);
  await embolism.uncheck();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('Emergency surgery');
  await tree.getByRole('checkbox', { name: 'None of the above' }).check();
  await expect(hf).not.toBeChecked();
  await expect(results).toHaveCount(0);
  await expect(tree.getByRole('status')).toContainText('Earlier positive features');
  await tree.getByRole('button', { name: 'Continue' }).click();
  await expect(hfPanel).not.toBeVisible();
  await expect(tree.locator('[data-dt-path] [data-dt-node="emergency-surgery"]')).toHaveCount(0);
  await page.getByText('Whole algorithm, all branches', { exact: true }).click();
  await expect(page.locator('#timing [data-dt-whole]')).toContainText('Valvia adaptation');
  await expect(page.locator('#timing [data-dt-whole]')).toContainText('None of the above');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
});

test('persistent infection and sepsis gates keep an independent emergency visible and clear stale findings', async ({
  page,
}) => {
  const tree = await open(page);
  await tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' }).check();
  await tree.getByRole('checkbox', { name: 'Uncontrolled infection' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hf = tree.locator('[data-parallel-panel="shock"] [data-dt-path]');
  const infection = tree.locator('[data-parallel-panel="local-complications"] [data-dt-path]');
  const results = tree.locator('[data-parallel-results] > li');
  await hf.getByRole('button', { name: 'Yes', exact: true }).click();
  for (const id of ['local-complications', 'persistent-cultures', 'persistent-sepsis']) {
    await infection.locator(`[data-dt-node="${id}"]`).getByRole('button', { name: 'No', exact: true }).click();
  }
  await expect(infection.locator('[data-dt-node="unresolved-infection"]')).toBeVisible();
  await expect(results.first()).toContainText('Emergency surgery');
  await expect(results.last()).not.toContainText('Class I');
  // Culture-negative persistent sepsis is independently eligible with appropriate therapy and source control.
  await infection
    .locator('[data-dt-node="persistent-sepsis"]')
    .getByRole('button', { name: 'Yes', exact: true })
    .click();
  await expect(results).toHaveCount(1);
  for (const id of ['appropriate-therapy', 'source-control']) {
    await infection.locator(`[data-dt-node="${id}"]`).getByRole('button', { name: 'Yes', exact: true }).click();
  }
  await expect(results.last()).toContainText('should be considered');
  await expect(results.last()).toContainText('Class IIa');
  await infection
    .locator('[data-dt-node="source-control"]')
    .getByRole('button', { name: 'Unsure', exact: true })
    .click();
  await expect(results.last()).not.toContainText('Class IIa');
  await expect(results.first()).toContainText('Emergency surgery');
});

test('separate PVE and resistant-organism panels allow concurrent indications', async ({ page }) => {
  const tree = await open(page);
  await tree.getByRole('checkbox', { name: 'Fungal or multiresistant IE' }).check();
  await tree.getByRole('checkbox', { name: 'Possible S. aureus or non-HACEK Gram-negative IE' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const fungal = tree.locator('[data-parallel-panel="fungal-multiresistant"] [data-dt-path]');
  const pve = tree.locator('[data-parallel-panel="pve-status"] [data-dt-path]');
  const results = tree.locator('[data-parallel-results] > li');
  await fungal.getByRole('button', { name: 'Neither', exact: true }).click();
  await pve.getByRole('button', { name: 'Yes', exact: true }).click();
  await pve.getByRole('button', { name: 'S. aureus', exact: true }).click();
  await expect(results.first()).toContainText('Class IIa');
  await expect(results.last()).not.toContainText('Class I');
  await pve.getByRole('button', { name: 'Non-HACEK Gram-negative organism', exact: true }).click();
  await expect(results.first()).toContainText('Class IIa');
  await fungal.getByRole('button', { name: 'Confirmed multiresistant organism', exact: true }).click();
  await expect(results).toHaveCount(2);
  await expect(results.last()).toContainText('Class I');
  await pve.locator('[data-dt-node="pve-status"]').getByRole('button', { name: 'No', exact: true }).click();
  await expect(results.last()).not.toContainText('Class IIa');
  await fungal.getByRole('button', { name: 'Fungal IE', exact: true }).click();
  await expect(results.first()).toContainText('Class I');
});

test('isolated vegetation option requires low surgical risk and neurological timing remains conditional', async ({
  page,
}) => {
  const tree = await open(page);
  const unknown = tree.getByRole('radio', { name: 'Unknown or assessment pending' });
  const ich = tree.getByRole('radio', { name: 'Intracranial haemorrhage' });
  const tia = tree.getByRole('radio', { name: 'Transient ischaemic attack (TIA)' });
  await tree.getByRole('checkbox', { name: 'High risk of embolism or established embolism' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const embolism = tree.locator('[data-parallel-panel="emboli-despite-therapy"] [data-dt-path]');
  const results = tree.locator('[data-parallel-results] > li');
  for (const id of ['emboli-despite-therapy', 'other-reason']) {
    await embolism.locator(`[data-dt-node="${id}"]`).getByRole('button', { name: 'No', exact: true }).click();
  }
  const size = embolism.locator('[data-dt-node="no-embolus"]');
  await expect(size).toContainText('≥10 mm'); // 9 mm does not meet the written threshold; 10 and 12 do.
  await size.getByRole('button', { name: 'No', exact: true }).click();
  await expect(results.first()).not.toContainText('Class IIb');
  await size.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results).toHaveCount(0);
  const risk = embolism.locator('[data-dt-node="operative-risk"]');
  await risk.getByRole('button', { name: 'No', exact: true }).click();
  await expect(results.first()).not.toContainText('Class IIb');
  await risk.getByRole('button', { name: 'Unsure', exact: true }).click();
  await expect(results.first()).not.toContainText('Class IIb');
  await risk.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results.first()).toContainText('may be considered');
  await expect(results.first()).toContainText('Class IIb');
  await expect(unknown).toBeChecked();
  await expect(results.first()).toContainText('Neurological assessment is incomplete');
  await ich.check();
  const outcome = embolism.locator('[data-dt-node="urgent-class-iib"]');
  await expect(outcome).toContainText('No fixed deadline');
  await expect(results.first()).toContainText('No fixed deadline');
  await expect(results.first()).not.toContainText('3–5 days');
  await tia.check();
  await expect(outcome).toContainText('without delay');
  await expect(results.first()).toContainText('without delay');
  await expect(results.first()).not.toContainText('No fixed deadline');
  await ich.check();
  await tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hf = tree.locator('[data-parallel-panel="shock"] [data-dt-path]');
  await hf.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results.first()).toContainText('Emergency surgery indication');
  await expect(results.first()).toContainText('Escalate haemodynamic instability immediately');
  await expect(results.last()).toContainText('Class IIb');
  await tree.getByRole('button', { name: 'Start again' }).click();
  await expect(unknown).toBeChecked();
  await expect(results).toHaveCount(0);
});

test('whole algorithm shows source differences, safety gates and neurological qualifiers', async ({ page }) => {
  await open(page);
  await page.getByText('Whole algorithm, all branches', { exact: true }).click();
  const whole = page.locator('#timing [data-dt-whole]');
  await expect(whole).toContainText('Have blood cultures remained positive for more than one week');
  await expect(whole).toContainText('persistent sepsis attributed to IE');
  await expect(whole).toContainText('metastatic septic foci adequately controlled');
  await expect(whole).toContainText('Is prosthetic valve endocarditis');
  await expect(whole).toContainText('low operative risk');
  await expect(whole).toContainText('No fixed deadline after intracranial haemorrhage');
  await expect(whole).not.toContainText('Not yet clinically reviewed');
  await expect(whole).not.toContainText('Non-urgent surgery (during the same admission)');
});

test('all-negative infection and organism assessment gives no surgical class', async ({ page }) => {
  const tree = await open(page);
  for (const name of [
    'Uncontrolled infection',
    'Fungal or multiresistant IE',
    'Possible S. aureus or non-HACEK Gram-negative IE',
  ]) {
    await tree.getByRole('checkbox', { name }).check();
  }
  await tree.getByRole('button', { name: 'Continue' }).click();
  const infection = tree.locator('[data-parallel-panel="local-complications"] [data-dt-path]');
  for (const id of ['local-complications', 'persistent-cultures', 'persistent-sepsis']) {
    await infection.locator(`[data-dt-node="${id}"]`).getByRole('button', { name: 'No', exact: true }).click();
  }
  await tree
    .locator('[data-parallel-panel="fungal-multiresistant"] [data-dt-path]')
    .getByRole('button', { name: 'Neither', exact: true })
    .click();
  const pve = tree.locator('[data-parallel-panel="pve-status"] [data-dt-path]');
  await pve.getByRole('button', { name: 'Yes', exact: true }).click();
  await pve.getByRole('button', { name: 'Neither', exact: true }).click();
  const results = tree.locator('[data-parallel-results] > li');
  await expect(results).toHaveCount(3);
  for (const result of await results.all()) await expect(result).not.toContainText('Class I');
});

test.describe('static fallback without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('qualifies the full figure and keeps uncertainty gates visible in print', async ({ page }) => {
    await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#timing');
    const whole = page.locator('#timing [data-dt-whole]');
    await expect(whole).toBeVisible();
    await expect(whole).toContainText('No fixed deadline after intracranial haemorrhage');
    await expect(whole).toContainText('low operative risk');
    await expect(whole).toContainText('Unresolved infection indication');
    await expect(whole).toContainText('The labelled independent check applies to all opening answers');
    await expect(whole).toContainText('Early surgical PVE — surgery recommended (timing not specified by Table 19)');
    await expect(whole).toContainText('Medical surveillance conclusion withheld');
    await expect(whole).not.toContainText('Not yet clinically reviewed');
    await page.emulateMedia({ media: 'print' });
    await expect(whole).toBeVisible();
    await expect(whole.getByText('No fixed deadline after intracranial haemorrhage', { exact: false })).toBeVisible();
  });
});
