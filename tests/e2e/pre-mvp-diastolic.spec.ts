import { expect, test, type Locator, type Page } from '@playwright/test';

const group = 'diastolic-function-and-filling-pressures/';
const tree = (page: Page, block: string): Locator => page.locator(`section#${block} [data-decision-tree]`);
const last = (algorithm: Locator): Locator => algorithm.locator('[data-dt-path] > .dt-card').last();
async function answer(algorithm: Locator, label: string) {
  await last(algorithm).getByRole('button', { name: label, exact: true }).click();
}

const eligible = 'Assessment complete and no alternative diagnosis explains the findings';
const setting = 'Adult outpatient or non-operative acute hospital assessment';
const sinus = 'Sinus rhythm — Figure 3 applicable';

test('A08: EF 35% and unknown EF cannot reach HFpEF; alternatives must be assessed', async ({ page }) => {
  await page.goto(group + 'hfpef-diagnosis/');
  const algorithm = tree(page, 'hfpef-algorithm');
  await answer(algorithm, setting);
  await answer(algorithm, 'Yes');
  await answer(algorithm, 'No, LVEF <50%');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'outside-population');
  await expect(last(algorithm)).toHaveClass(/dt-card--stop/);
  const ef = algorithm.locator('[data-dt-path] [data-dt-node="ef"]');
  await ef.getByRole('button', { name: 'Unknown or unreliable LVEF' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'incomplete-workup');
  await ef.getByRole('button', { name: 'Yes', exact: true }).click();
  await answer(algorithm, 'Assessment incomplete or uncertain');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'incomplete-workup');
  const alternatives = algorithm.locator('[data-dt-path] [data-dt-node="exclusions-assessed"]');
  await alternatives.getByRole('button', { name: eligible }).click();
  await answer(algorithm, sinus);
  await answer(algorithm, 'LAP elevated');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'hfpef-rest-sinus');
  await expect(last(algorithm)).toContainText('LVEF ≥50%');
  await expect(last(algorithm)).toContainText('Not yet clinically reviewed');
  await ef.getByRole('button', { name: 'No, LVEF <50%' }).click();
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="hfpef-rest-sinus"]')).toHaveCount(0);
});

test('A08: PCWP 12 at rest alone remains unresolved; 27 with adequate exercise supports HFpEF', async ({ page }) => {
  await page.goto(group + 'hfpef-diagnosis/');
  const algorithm = tree(page, 'hfpef-algorithm');
  for (const label of [
    setting,
    'Yes',
    'Yes',
    eligible,
    sinus,
    'Dyspnoea with LAP normal by rest echo',
    'RHC instead of exercise echo',
  ]) {
    await answer(algorithm, label);
  }
  await answer(algorithm, 'Rest PCWP ≤15 mmHg without adequate exercise haemodynamics');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'rest-only');
  await expect(last(algorithm)).toContainText('Exertional HFpEF remains possible');
  await expect(last(algorithm)).not.toContainText('Non-cardiac dyspnoea');
  const rhc = algorithm.locator('[data-dt-path] [data-dt-node="rhc"]');
  await rhc.getByRole('button', { name: 'PCWP ≥25 mmHg on adequate exercise', exact: true }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'hfpef');
  await rhc
    .getByRole('button', { name: 'Rest PCWP ≤15 mmHg and exercise PCWP <25 mmHg on adequate exercise', exact: true })
    .click();
  await answer(
    algorithm,
    'Concordant interpretable supine assessment with PCWP/CO slope ≤2 and no other discordant findings',
  );
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'non-cardiac');
  await expect(last(algorithm)).toContainText('does not prove a specific cause');
});

test('A12: normal main LAP variables cannot erase independent diagnostic evidence', async ({ page }) => {
  await page.goto(group + 'diastolic-dysfunction-grading/');
  const algorithm = tree(page, 'lap-algorithm');
  // Normal e′ 9/11, E/e′ 9, TRV 2.2, PASP 25; E/A 0.65 and LAVi 43 are independently abnormal.
  await answer(algorithm, setting);
  await answer(algorithm, 'General pathway applicable with reliable measurements');
  await answer(algorithm, 'All normal');
  await answer(algorithm, 'Discordant diagnostic markers or uncertain assessment');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'normal-lap-discordant');
  await expect(last(algorithm)).toContainText('No diastolic grade assigned');
  // Concordant E/A 1.2 and LAVi 29, no other discordant evidence.
  const markers = algorithm.locator('[data-dt-path] [data-dt-node="diagnostic-integration"]');
  await markers.getByRole('button', { name: 'Concordant with normal diastolic function', exact: true }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'normal-df');
  await expect(last(algorithm)).toContainText('normal LAP at rest does not exclude exercise-induced elevation');
});

test('A13: unreliable LBBB or paced fused mitral filling stops general grading', async ({ page }) => {
  await page.goto(group + 'diastolic-dysfunction-grading/');
  const algorithm = tree(page, 'lap-algorithm');
  await answer(algorithm, setting);
  await expect(last(algorithm)).toContainText('Left bundle branch block (LBBB)');
  await expect(last(algorithm)).toContainText('E/A fusion');
  await answer(algorithm, 'Special population or unreliable measurements');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'special-population');
  await expect(last(algorithm)).toContainText('Do not assign a grade from unreliable');
  await page.goto(group + 'diastolic-special-populations/#conduction-and-pacing');
  await expect(page.locator('section#conduction-and-pacing')).toContainText('not a universally validated replacement');
});

test('A21: age 60 has both printed ranges and a visible source boundary warning', async ({ page }) => {
  await page.goto(group + 'diastolic-parameters/#normal-ranges-by-age');
  const section = page.locator('section#normal-ranges-by-age');
  await expect(section).toContainText('40–60 years');
  await expect(section).toContainText('60–80 years');
  await expect(section).toContainText('Age 60 overlaps');
  await expect(page.locator('section#derivation')).toContainText('not diagnostic cut-offs');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('static whole algorithm retains the new safety conditions as printed output', async ({ page }) => {
  await page.goto(group + 'hfpef-diagnosis/');
  const whole = page.locator('section#hfpef-algorithm .fc-whole');
  await expect(whole).toContainText('LVEF confirmed ≥50%');
  await expect(whole).toContainText('Alternative cardiac and non-cardiac causes adequately assessed');
  await expect(whole).toContainText('Exertional HFpEF remains possible');
  await expect(whole).not.toContainText('HFpEF confirmed');
  await page.goto(group + 'diastolic-dysfunction-grading/');
  await expect(page.locator('section#lap-algorithm .fc-whole')).toContainText(
    'Normal resting LAP supported; diastolic function requires integration',
  );
});
