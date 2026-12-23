import { expect, test, type Page } from '@playwright/test';

const MS = 'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/mitral-stenosis-intervention-thresholds/';
const MIXED = 'valvular-heart-disease/multiple-and-mixed-valve-disease/';
const RHEUMATIC = 'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/rheumatic-ms-severity-grading/';
const ASD = 'congenital-heart-disease-paediatric-and-adult/atrial-septal-defect/';
const TEE = 'transoesophageal-echocardiography/tee-screening-before-structural-interventions/';
const tree = (page: Page) => page.locator('section#algorithm [data-decision-tree]');
const path = (page: Page) => tree(page).locator('[data-dt-path] > .dt-card');
const question = (page: Page, id: string) => tree(page).locator(`[data-dt-path] [data-dt-node="${id}"]`);
const paroxysmal = 'Yes — paroxysmal AF, including established recurrent AF';
const suitable = 'No — confirmed suitable and contraindications excluded';
const noRisk = 'No — AF absent and no other qualifying risk factor';
const click = async (page: Page, ...answers: string[]) => {
  for (const answer of answers) await path(page).last().getByRole('button', { name: answer, exact: true }).click();
};
const end = async (page: Page, id: string) => {
  const card = path(page).last();
  await expect(card).toHaveAttribute('data-dt-node', id);
  await expect(card).toHaveAttribute('data-dt-state', 'end');
  return card;
};

test('B06: recurrent paroxysmal and new-onset AF both qualify, with confirmed suitability only', async ({ page }) => {
  await page.goto(MS + '#algorithm');
  await click(page, 'No', paroxysmal);
  await expect(path(page).last()).toContainText('TOE exclusion of LA thrombus');
  await expect(path(page).last()).toContainText('More than mild MR');
  await click(page, suitable);
  const rec = await end(page, 'pmc-consider');
  await expect(rec).toContainText('Class IIa');
  await expect(rec).toContainText('Level C');
  await expect(rec).not.toContainText('Not yet clinically reviewed');
  await question(page, 'high-risk').getByRole('button', { name: 'Yes — new-onset AF', exact: true }).click();
  await click(page, suitable);
  await end(page, 'pmc-consider');
  // Change AF history; the prior recommendation is cleared, not retained as a hidden answer.
  await question(page, 'high-risk').getByRole('button', { name: noRisk, exact: true }).click();
  await expect(question(page, 'pmc-consider')).toHaveCount(0);
  await click(page, 'No');
  await end(page, 'follow-up');
  await question(page, 'high-risk')
    .getByRole('button', { name: 'Permanent AF only, without another qualifying risk factor', exact: true })
    .click();
  const permanent = await end(page, 'af-assessment');
  await expect(permanent).toContainText('Permanent AF is unfavourable for PMC');
  await expect(permanent).toHaveClass(/dt-card--stop/);
  await expect(question(page, 'follow-up')).toHaveCount(0);
  await question(page, 'high-risk')
    .getByRole('button', { name: 'Permanent AF with another qualifying risk factor', exact: true })
    .click();
  await expect(await end(page, 'af-assessment')).toContainText('another risk marker qualifies');
});

test('B06: LA thrombus, suitability uncertainty and inconclusive exercise cannot yield routine PMC', async ({
  page,
}) => {
  await page.goto(MS);
  await click(page, 'No', paroxysmal, 'Yes');
  await click(page, 'No or unknown');
  await expect(await end(page, 'assessment-unresolved')).toHaveClass(/dt-card--stop/);
  await question(page, 'pmc-unsuitable')
    .getByRole('button', { name: 'Unknown or incompletely assessed', exact: true })
    .click();
  await end(page, 'assessment-unresolved');
  await expect(question(page, 'pmc-consider')).toHaveCount(0);
  await question(page, 'high-risk').getByRole('button', { name: noRisk, exact: true }).click();
  await click(page, 'Not assessed or inconclusive');
  await end(page, 'assessment-unresolved');
  await expect(question(page, 'follow-up')).toHaveCount(0);
});

test('B15: mixed MS/MR evaluation is explicit beside grading and preserves source boundary', async ({ page }) => {
  await page.goto(MIXED + '#mixed-ms-mr');
  const section = page.locator('#mixed-ms-mr');
  await expect(section).toContainText('MVA ≤1.5 cm²');
  await expect(section).toContainText('MVA <1.5 cm²');
  await expect(section).toContainText('exactly 1.5 cm²');
  await expect(section).toContainText('MVA 1.7 cm²');
  await expect(section).toContainText('not an automatic decision');
  await expect(section).toContainText('more than mild MR');
  await page.goto(RHEUMATIC + '#mixed-mitral-context');
  await expect(page.locator('#mixed-mitral-context')).toContainText(
    'the area alone establishes neither suitability nor a replacement indication',
  );
});

test('B16: direct ASD rim and structural TEE links keep the anatomical prerequisite visible', async ({ page }) => {
  await page.goto(ASD + '#rims');
  await expect(page.locator('#rims')).toContainText(
    'isolated secundum ASD and normal pulmonary venous connections are confirmed',
  );
  const gate = page.locator('#anatomy-before-rims');
  await expect(gate).toContainText('An apparently intact fossa ovalis does not exclude');
  await expect(gate).toContainText('bicaval TEE');
  await expect(gate).toContainText('withhold a negative shunt conclusion and routine secundum rim assessment');
  await page.goto(TEE + '#septal-evaluation');
  await expect(page.locator('#septal-evaluation')).toContainText(
    'Confirm both caval junctions and pulmonary venous connections',
  );
  await expect(page.locator('#sinus-venosus-screening')).toContainText(
    'do not report an excluded shunt or enter routine secundum device rim assessment',
  );
  await expect(page.locator('#venous-connections-imaging')).toContainText('CMR or cardiac CT');
});

test.describe('B06: static source and draft class remain visible', () => {
  test.use({ javaScriptEnabled: false });
  test('no-JavaScript and print retain the decision criteria and IIa C limits', async ({ page }) => {
    await page.goto(MS + '#algorithm');
    const whole = page.locator('#algorithm .fc-whole');
    await expect(whole.locator('#algorithm--high-risk')).toContainText('established recurrent AF');
    await expect(whole.locator('#algorithm--pmc-unsuitable')).toContainText('LA thrombus');
    const card = whole
      .locator('.fc-outcome', { has: page.getByText('PMC should be considered', { exact: true }) })
      .first();
    await expect(card).toBeVisible();
    await expect(card).toContainText('Class IIa');
    await expect(card).toContainText('Level C');
    await expect(card).not.toContainText('Not yet clinically reviewed');
    await page.emulateMedia({ media: 'print' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('no unfavourable clinical/anatomical characteristics or PMC contraindications');
  });
});
