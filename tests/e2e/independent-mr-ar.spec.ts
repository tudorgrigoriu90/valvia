import { expect, test, type Page } from '@playwright/test';

const V = 'valvular-heart-disease/';
const MR_DIR = V + 'mitral-valve-disease/mitral-regurgitation/';
const AR_DIR = V + 'aortic-valve-disease/aortic-regurgitation/';
const MR = MR_DIR + 'primary-mr-intervention-thresholds/';
const AR = AR_DIR + 'aortic-regurgitation-intervention-thresholds/';
const STABLE = 'Established chronic and stable';
const ACUTE = 'Acute onset or deterioration suspected, or haemodynamic instability';
const UNKNOWN = 'Acuity not established';
const UNRESOLVED = 'Attribution or functional capacity uncertain / unable to test';
const path = (page: Page) => page.locator('#algorithm [data-dt-path] > .dt-card');
const card = (page: Page, id: string) => page.locator('#algorithm [data-dt-path] [data-dt-node="' + id + '"]');

async function steps(page: Page, ...choices: string[]) {
  for (const choice of choices) await path(page).last().getByRole('button', { name: choice, exact: true }).click();
}

test('V01: acute MR and AR direct fragments and reset never reach elective output without chronicity', async ({
  page,
}) => {
  for (const [url, detail] of [
    [MR, 'papillary muscle rupture'],
    [AR, 'type A dissection'],
  ] as const) {
    await page.goto(url + '#algorithm');
    await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acuity');
    await steps(page, ACUTE);
    await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acute-review');
    await expect(path(page).last()).toContainText(detail);
    await expect(path(page).last().locator('.dt-badge:not(.dt-badge--draft)')).toHaveCount(0);
    await page.locator('#algorithm').getByRole('button', { name: 'Start again' }).click();
    await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acuity');
    await steps(page, UNKNOWN);
    await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acuity-review');
    await expect(path(page).last().locator('.dt-badge:not(.dt-badge--draft)')).toHaveCount(0);
  }
  await page.goto(AR_DIR + 'tavi-for-aortic-regurgitation/#tavi-ar');
  await expect(page.locator('#tavi-ar')).toContainText('established chronic, stable AR');
  await expect(page.locator('#tavi-ar')).toContainText(
    'Do not apply elective TAVI criteria while acuity is unresolved',
  );
});

test('V01: direct search returns the same first acuity gate in adult mode', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('searchbox', { name: 'Search' }).fill('Primary MR intervention thresholds');
  await search.getByRole('link', { name: /Primary MR: intervention thresholds/ }).click();
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acuity');
  await steps(page, ACUTE);
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'acute-review');
});

test('V06 and V07: uncertain capacity and unconfirmed SPAP cannot lead to watchful waiting or pressure-only surgery', async ({
  page,
}) => {
  await page.goto(MR + '#algorithm');
  await steps(
    page,
    STABLE,
    'No independent cardiac surgery planned (including catheter-only treatment)',
    UNRESOLVED,
    'No or unknown',
  );
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'functional-review');
  await expect(card(page, 'watchful-waiting')).toHaveCount(0);
  await card(page, 'symptoms').getByRole('button', { name: 'No', exact: true }).click();
  await steps(page, 'No', 'Unconfirmed or unreliable pressure / competing cause unresolved', 'No');
  await expect(path(page).last().getByRole('button', { name: 'Yes — confirmed resting SPAP >50 mmHg' })).toHaveCount(0);
  await steps(page, 'Pressure unconfirmed; qualifying AF not established', 'No');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'marker-review');
  await expect(card(page, 'surgery-class-iia')).toHaveCount(0);
  await card(page, 'spap-confidence')
    .getByRole('button', { name: 'Confirmed resting SPAP >50 mmHg', exact: true })
    .click();
  await steps(page, 'No', 'Yes — confirmed resting SPAP >50 mmHg');
  await expect(path(page).last()).toContainText('Class IIa');
  await expect(path(page).last()).toContainText('Not yet clinically reviewed');
});

test('V06 and V11: apparently asymptomatic severe AR has exercise assessment and separate aorta follow-up', async ({
  page,
}) => {
  await page.goto(AR + '#algorithm');
  await steps(
    page,
    STABLE,
    'No — assessed, no independent indication',
    'Yes',
    'None of the three operations planned (including catheter-only)',
    'No',
    'No',
    'No',
  );
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'exercise-assessment');
  await steps(page, 'Test not done / unsafe / infeasible, or findings uncertain');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'functional-review');
  await card(page, 'exercise-assessment')
    .getByRole('button', { name: 'No symptoms and preserved exercise capacity documented', exact: true })
    .click();
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'follow-up');
  await expect(page.locator('#aortic-surveillance')).toContainText('>45 mm');
  await expect(page.locator('#aortic-surveillance')).toContainText('>3 mm');
  await expect(page.locator('#aortic-surveillance')).toContainText('every two years');
});

test('V12: staged PCI is a distinct reassessment pathway; CABG remains separate', async ({ page }) => {
  await page.goto(MR_DIR + 'secondary-mr-intervention-criteria/#algorithm');
  await steps(
    page,
    'No surgery planned; CAD present or isolated pathway criteria not established',
    'Confirmed selected patient and staged PCI plan',
  );
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'smr-pci');
  await expect(path(page).last()).toContainText('Class IIb');
  await expect(path(page).last()).toContainText('Level C');
  await expect(path(page).last()).toContainText('Reassess after revascularisation');
  await expect(path(page).last()).toContainText('at least twice yearly');
  await card(page, 'operation-plan').getByRole('button', { name: 'CABG planned', exact: true }).click();
  await steps(page, 'Severe ventricular SMR');
  await expect(path(page).last()).toContainText('Class I');
  await expect(path(page).last()).toContainText('Level B');
});

test('V13, V29, V30: notes are visible on the direct references', async ({ page }) => {
  await page.goto(MR_DIR + 'ventricular-secondary-mr-severity-grading/#pisa-timing');
  await expect(page.locator('#pisa-timing')).toContainText('whole-jet VTI');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await page.goto('reference-and-methodology/key-formulas/#pisa-limitations');
  await expect(page.locator('#pisa-limitations')).toContainText('21%');
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/#valvular-cut-offs');
  await expect(page.locator('#mr-stress-context')).toContainText(
    '18 mm meets the table criterion but not the narrative',
  );
  await expect(page.locator('#ar-stress-limitations')).toContainText('tachycardia shortens diastole');
});
