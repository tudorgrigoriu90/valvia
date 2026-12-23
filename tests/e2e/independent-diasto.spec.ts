import { expect, test, type Locator, type Page } from '@playwright/test';

const group = 'diastolic-function-and-filling-pressures/';
const setting = 'Adult outpatient or non-operative acute hospital assessment';
const tree = (page: Page, block: string): Locator => page.locator(`#${block} [data-decision-tree]`);
const last = (algorithm: Locator): Locator => algorithm.locator('[data-dt-path] > .dt-card').last();
const answer = (algorithm: Locator, name: string) => last(algorithm).getByRole('button', { name, exact: true }).click();

async function eligible(algorithm: Locator) {
  for (const label of [
    setting,
    'Yes',
    'Yes',
    'Assessment complete and no alternative diagnosis explains the findings',
  ]) {
    await answer(algorithm, label);
  }
}

test('V04: AF two initial and one ancillary sign is indeterminate; editing the rhythm clears the old outcome', async ({
  page,
}) => {
  await page.goto(group + 'hfpef-diagnosis/#hfpef-algorithm');
  const algorithm = tree(page, 'hfpef-algorithm');
  await eligible(algorithm);
  await answer(algorithm, 'Atrial fibrillation — Figure 8 applicable');
  await expect(last(algorithm)).toContainText('septal E/e′ >11');
  await expect(last(algorithm)).toContainText('DT ≤160 ms');
  await answer(algorithm, '2');
  await answer(algorithm, 'One');
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="af-indeterminate"]')).toContainText(
    'Neither normal nor elevated pressure is established',
  );
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="hfpef-rest-af"]')).toHaveCount(0);
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'exercise');
  await algorithm
    .locator('[data-dt-path] [data-dt-node="af-signs"]')
    .getByRole('button', { name: '3–4', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'hfpef-rest-af');
  await expect(last(algorithm)).toContainText('moderate accuracy');
  await expect(last(algorithm)).not.toContainText('Not yet clinically reviewed');
  await algorithm
    .locator('[data-dt-path] [data-dt-node="lap-method"]')
    .getByRole('button', { name: 'Other excluded population or uncertain applicable method' })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'method-unresolved');
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="hfpef-rest-af"]')).toHaveCount(0);
});

test('V08: low absolute PCWP cannot yield negative exercise classification before slope review', async ({ page }) => {
  await page.goto(group + 'hfpef-diagnosis/#hfpef-algorithm');
  const algorithm = tree(page, 'hfpef-algorithm');
  await eligible(algorithm);
  for (const label of [
    'Sinus rhythm — Figure 3 applicable',
    'Dyspnoea with LAP normal by rest echo',
    'RHC instead of exercise echo',
    'Rest PCWP ≤15 mmHg and exercise PCWP <25 mmHg on adequate exercise',
  ]) {
    await answer(algorithm, label);
  }
  await expect(last(algorithm)).toContainText('2.5 mmHg·min/L');
  await answer(algorithm, 'PCWP/CO slope >2 mmHg·min/L or other discordant findings');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'rhc-discordant');
  await expect(last(algorithm)).toContainText('low absolute pressures do not exclude it');
  const slope = algorithm.locator('[data-dt-path] [data-dt-node="rhc-slope"]');
  await slope
    .getByRole('button', { name: 'Slope unavailable or unreliable or protocol not comparable', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'no-result');
  await slope
    .getByRole('button', {
      name: 'Concordant interpretable supine assessment with PCWP/CO slope ≤2 and no other discordant findings',
      exact: true,
    })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'non-cardiac');
});

test('V09: direct Figure 3 entry explicitly stops normal pregnancy and intraoperative assessment', async ({ page }) => {
  await page.goto(group + 'diastolic-dysfunction-grading/#lap-algorithm');
  const algorithm = tree(page, 'lap-algorithm');
  await answer(algorithm, 'Normal pregnancy');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'outside-setting');
  await expect(last(algorithm)).toContainText('does not exclude cardiac disease during pregnancy');
  await algorithm
    .locator('[data-dt-path] [data-dt-node="setting"]')
    .getByRole('button', { name: 'Intraoperative assessment', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'outside-setting');
  await algorithm
    .locator('[data-dt-path] [data-dt-node="setting"]')
    .getByRole('button', { name: setting, exact: true })
    .click();
  await answer(algorithm, 'General pathway applicable with reliable measurements');
  await answer(algorithm, 'Reduced e′ only');
  await answer(algorithm, '≤0.8');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'grade-1');
});

test.describe('Independent diastology static paths', () => {
  test.use({ javaScriptEnabled: false });
  test('Scope, Figure 8 counts and pressure–flow uncertainty are available in the no-script whole algorithm', async ({
    page,
  }) => {
    await page.goto(group + 'hfpef-diagnosis/#hfpef-algorithm');
    const whole = page.locator('#hfpef-algorithm .fc-whole');
    await expect(whole).toContainText('Normal pregnancy, intraoperative assessment or child');
    await expect(whole).toContainText('AF Figure 8 — mean LAP remains indeterminate');
    await expect(whole).toContainText('PCWP/CO slope >2 mmHg·min/L');
    await expect(whole).toContainText('Discordant haemodynamics — HFpEF remains unresolved');
    await page.goto(group + 'diastolic-parameters/#normal-ranges-by-age');
    await expect(page.locator('#normal-ranges-by-age h2')).toContainText(
      'not normal pregnancy or intraoperative assessment',
    );
    await page.goto(group + 'diastolic-special-populations/#af-lap-pathway');
    await expect(page.locator('#af-lap-pathway .fc-whole')).toContainText(
      'Normal pregnancy, intraoperative assessment or child',
    );
  });
});
