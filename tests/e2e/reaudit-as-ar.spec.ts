import { expect, test, type Page } from '@playwright/test';

const AR =
  'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';
const AS = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';
const tree = (page: Page) => page.locator('#algorithm [data-decision-tree]');
const path = (page: Page) => tree(page).locator('[data-dt-path] > .dt-card');
const card = (page: Page, id: string) => tree(page).locator('[data-dt-path] [data-dt-node="' + id + '"]');
async function answers(page: Page, ...choices: string[]) {
  for (const choice of choices) await path(page).last().getByRole('button', { name: choice, exact: true }).click();
}
const NO_ROOT = 'No — assessed, no independent indication';
const CABG = 'CABG planned (other surgery not confirmed)';
const ASCENDING = 'Ascending aortic surgery planned (other surgery not confirmed)';
const NO_BP = 'No — no qualifying fall (including exactly 20 mmHg)';
const BP = 'Yes — sustained drop >20 mmHg';
const HIGH_GRADIENT = 'Severe concordant high-gradient AS (mean gradient ≥40 mmHg and Vmax ≥4 m/s)';
const PRESERVED = 'Confirmed severe low-flow low-gradient AS (SVi ≤35 mL/m² and mean gradient <40 mmHg) with LVEF ≥50%';
const MODE = 'All remaining candidates for a bioprosthesis (excluding separately specified special techniques)';

test('B01: planned CABG, ascending surgery and both independently preclude follow-up in severe AR', async ({
  page,
}) => {
  await page.goto(AR);
  await answers(
    page,
    'Established chronic and stable',
    NO_ROOT,
    'Yes',
    CABG,
    'Yes — symptoms or qualifying LV measurement',
  );
  await expect(card(page, 'concomitant-cabg')).toContainText('Class I');
  await expect(card(page, 'concomitant-cabg')).toContainText('Level C');
  await expect(card(page, 'concomitant-independent')).toContainText('Level B');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'concomitant-review');
  await card(page, 'concomitant-surgery').getByRole('button', { name: ASCENDING, exact: true }).click();
  await expect(card(page, 'concomitant-cabg')).toHaveCount(0);
  await expect(card(page, 'concomitant-independent')).toHaveCount(0);
  await answers(page, 'No — assessed');
  await expect(card(page, 'concomitant-ascending')).toContainText('Level C');
  await card(page, 'concomitant-surgery')
    .getByRole('button', { name: 'CABG and ascending aortic surgery planned', exact: true })
    .click();
  await answers(page, 'No — assessed');
  await expect(card(page, 'concomitant-both')).toContainText('CABG and ascending aortic surgery');
  await expect(card(page, 'follow-up')).toHaveCount(0);
  await card(page, 'concomitant-surgery')
    .getByRole('button', { name: 'None of the three operations planned (including catheter-only)', exact: true })
    .click();
  await answers(page, 'No', 'No', 'No', 'No symptoms and preserved exercise capacity documented');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'follow-up');
  await card(page, 'concomitant-surgery')
    .getByRole('button', { name: 'No qualifying operation confirmed; plans uncertain', exact: true })
    .click();
  await answers(page, 'No — assessed');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'concomitant-review');
  await expect(card(page, 'follow-up')).toHaveCount(0);
  await card(page, 'severe-ar').getByRole('button', { name: 'No', exact: true }).click();
  await answers(page, 'Yes');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'nonsevere-concomitant-review');
  await expect(card(page, 'concomitant-both')).toHaveCount(0);
});

test('B04: exercise-pressure IIa C is independent of low procedural risk; exact 20 and single BNP do not qualify', async ({
  page,
}) => {
  await page.goto(AS);
  await answers(page, 'No surgery planned (including catheter-only); severe AS confirmed');
  await answers(page, 'No', 'No', BP, 'Yes');
  await expect(card(page, 'exercise-bp-indication')).toContainText('Class IIa');
  await expect(card(page, 'exercise-bp-indication')).toContainText('Level C');
  await expect(card(page, 'procedural-risk')).toHaveCount(0);
  await expect(card(page, 'heart-team').getByRole('button', { name: 'Asymptomatic patients only' })).toBeHidden();
  await answers(page, 'Severe bicuspid AS with increased surgical risk and suitable anatomy');
  await expect(path(page).last()).toContainText('Class IIb');
  await card(page, 'exercise-bp').getByRole('button', { name: NO_BP, exact: true }).click();
  await expect(card(page, 'exercise-bp-indication')).toHaveCount(0);
  await answers(page, 'Yes', 'Uncertain or only a single elevated BNP');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'marker-review');
  await card(page, 'risk-markers')
    .getByRole('button', {
      name: 'Repeated unexplained BNP or NT-proBNP >3 times age- and sex-adjusted normal',
      exact: true,
    })
    .click();
  await answers(page, 'Yes');
  await expect(card(page, 'intervention')).toContainText('Level B');
  await card(page, 'procedural-risk').getByRole('button', { name: 'No', exact: true }).click();
  await expect(card(page, 'intervention')).toHaveCount(0);
  await answers(page, 'No qualifying BP fall and surveillance appropriate');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'surveillance');
});

test('B05: symptomatic phenotype indication and subsequent mode are separate statements with evidence levels', async ({
  page,
}) => {
  await page.goto(AS);
  await answers(page, 'No surgery planned (including catheter-only); severe AS confirmed');
  await answers(page, 'Yes', PRESERVED, 'Yes', MODE);
  await expect(card(page, 'symptomatic-preserved-ef')).toContainText('Class IIa');
  await expect(card(page, 'symptomatic-preserved-ef')).toContainText('Level B');
  await expect(card(page, 'savr-or-tavi')).toContainText('Class I');
  await expect(card(page, 'savr-or-tavi')).toContainText('mode of intervention');
  await expect(card(page, 'savr-or-tavi')).not.toContainText('Not yet clinically reviewed');
  await card(page, 'symptomatic-phenotype').getByRole('button', { name: HIGH_GRADIENT, exact: true }).click();
  await expect(card(page, 'symptomatic-preserved-ef')).toHaveCount(0);
  await expect(card(page, 'savr-or-tavi')).toHaveCount(0);
  await expect(card(page, 'symptomatic-high-gradient')).toContainText('Class I');
  await answers(page, 'Yes', 'Unsuitable for surgery and transfemoral access, alternative TAVI access feasible');
  await expect(path(page).last()).toContainText('Non-transfemoral TAVI');
  await expect(path(page).last()).toContainText('Class IIa');
  await card(page, 'symptomatic-phenotype')
    .getByRole('button', { name: 'Phenotype or severity unresolved / other pattern', exact: true })
    .click();
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'symptomatic-review');
  await expect(path(page).last().locator('.dt-badge--class-i')).toHaveCount(0);
});

test('re-audit safeguards are present in expanded print figures and source filter, cite original, reflect review status', async ({
  page,
}) => {
  for (const url of [AR, AS]) {
    await page.goto(url);
    const filter = page.getByRole('group', { name: 'Show values from' });
    await filter.getByRole('button', { name: /^ASE\b/ }).click();
    await expect(page.locator('#algorithm')).toBeHidden();
    await filter.getByRole('button', { name: 'ESC/EACVI' }).click();
    const whole = page.locator('#algorithm .fc-whole');
    await whole.getByText('Whole algorithm, all branches').click();
    await page.emulateMedia({ media: 'print' });
    await expect(whole).toBeVisible();
    if (url === AR) await expect(whole).toContainText('Not yet clinically reviewed');
    else await expect(whole).not.toContainText('Not yet clinically reviewed');
    await expect(page.locator('#algorithm')).toContainText('editorial safety adaptations');
    if (url === AR) {
      await expect(whole.locator('#algorithm--concomitant-cabg')).toContainText('Class I');
      await expect(whole.locator('#algorithm--concomitant-cabg')).toContainText('Level C');
    } else {
      await expect(whole.locator('#algorithm--exercise-bp-indication')).toContainText('Level C');
      await expect(whole.locator('#algorithm--symptomatic-preserved-ef')).toContainText('Class IIa');
      await expect(
        whole.locator('.fc-outcome', { hasText: 'TAVI may be considered for severe bicuspid AS' }),
      ).toContainText('Class IIb');
    }
    await page.emulateMedia({ media: 'screen' });
  }
});
