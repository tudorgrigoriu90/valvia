import { expect, test, type Locator, type Page } from '@playwright/test';

// Pre-launch audit 2026-12-20 (docs/safety/audit-2026-12-20-disposition.md): regressions for the algorithm
// findings, clicked through the real page as the auditor did.

const tree = (page: Page, block: string): Locator => page.locator(`section#${block} [data-decision-tree]`);

/** Answers the open question (the last card on the path) with the option of that label. */
async function answer(algorithm: Locator, label: string): Promise<void> {
  await algorithm
    .locator('[data-dt-path] > .dt-card')
    .last()
    .getByRole('button', { name: label, exact: false })
    .first()
    .click();
}

const options = (card: Locator): Locator => card.locator('.dt-option:visible .dt-option__label');

test.describe('audit 01: severe AS surveillance only for asymptomatic patients', () => {
  const url = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';

  test('symptomatic patients are not offered the asymptomatic surveillance branch', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'algorithm');
    await answer(algorithm, 'No surgery planned (including catheter-only); severe AS confirmed');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Severe concordant high-gradient AS');
    await answer(algorithm, 'Yes');
    const heartTeam = algorithm.locator('[data-dt-path] > [data-dt-node="heart-team"]');
    await expect(options(heartTeam)).toContainText([
      'Age <70 years and low surgical risk',
      'All remaining candidates for a bioprosthesis',
      'Age ≥70 years, tricuspid aortic valve, suitable anatomy',
    ]);
    await expect(heartTeam.getByRole('button', { name: 'Asymptomatic patients only' })).toBeHidden();
  });

  test('changing an asymptomatic answer to symptomatic removes the surveillance result', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'algorithm');
    await answer(algorithm, 'No surgery planned (including catheter-only); severe AS confirmed');
    const cards = algorithm.locator('[data-dt-path] > .dt-card');
    await answer(algorithm, 'No');
    await answer(algorithm, 'No');
    await answer(algorithm, 'No — no qualifying fall');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Severe high-gradient AS');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Asymptomatic patients only');
    await expect(cards.last()).toHaveAttribute('data-dt-node', 'surveillance');

    await algorithm.locator('[data-dt-node="symptoms"]').getByRole('button', { name: 'Yes' }).click();
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="surveillance"]')).toHaveCount(0);
    await expect(cards.last()).toHaveAttribute('data-dt-node', 'symptomatic-phenotype');
    await expect(cards.last().getByRole('button', { name: 'Asymptomatic patients only' })).toBeHidden();
  });

  test('the whole flowchart labels the restriction', async ({ page }) => {
    await page.goto(url);
    const restrictions = page.locator('section#algorithm .fc-only-if');
    expect(await restrictions.count()).toBeGreaterThanOrEqual(2);
    await expect(restrictions.filter({ hasText: '“LVEF <50% without another cause?” was answered “No”' })).toHaveCount(
      1,
    );
    await expect(restrictions.filter({ hasText: '“Symptoms?” was answered “No”' })).toHaveCount(2);
  });
});

test.describe('audit 02: tamponade never defers drainage without stability or at the score boundary', () => {
  const url = 'pericardial-disease/cardiac-tamponade/';

  test('asks about haemodynamic stability before the triage score', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'esc-management');
    const open = algorithm.locator('[data-dt-path] > .dt-card').last();
    await expect(open).toHaveAttribute('data-dt-node', 'stability');
    await answer(algorithm, 'No, or not known');
    await expect(open).toHaveAttribute('data-dt-state', 'end');
    await expect(algorithm.locator('[data-dt-path] > .dt-card--stop')).toHaveCount(1);
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="postpone"]')).toHaveCount(0);
  });

  test('a score of exactly 6, or above 6 from one category, gets no conclusion', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'esc-management');
    await answer(algorithm, 'Yes, stable');
    await answer(algorithm, 'No, assessed and not suspected');
    await answer(algorithm, 'No, assessed and not suspected');
    await answer(algorithm, 'Exactly 6 points');
    await expect(algorithm.locator('[data-dt-path] > .dt-card').last()).toHaveAttribute('data-dt-node', 'boundary');
    await expect(algorithm.locator('[data-dt-path] > .dt-card--stop')).toHaveCount(1);
  });
});

test.describe('audit 03: primary MR three-marker route needs low risk and a likely durable repair', () => {
  const url = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';

  test('asks for eligibility before the Class I repair and continues without it', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'algorithm');
    await answer(algorithm, 'Established chronic and stable');
    await answer(algorithm, 'No independent cardiac surgery planned (including catheter-only treatment)');
    const last = algorithm.locator('[data-dt-path] > .dt-card').last();
    for (const label of ['No', 'No', 'Reliable resting SPAP ≤50 mmHg', 'Yes']) await answer(algorithm, label);
    await expect(last).toHaveAttribute('data-dt-node', 'three-of-eligible');
    await answer(algorithm, 'Yes');
    await expect(last).toHaveAttribute('data-dt-node', 'repair-class-i');
    await expect(last.locator('.dt-badge:not(.dt-badge--draft)')).toHaveText('Class I');

    await algorithm.locator('[data-dt-node="three-of-eligible"]').getByRole('button', { name: 'No' }).click();
    await expect(last).toHaveAttribute('data-dt-node', 'af-spap');
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="repair-class-i"]')).toHaveCount(0);
  });
});

test.describe('audit 04: AR Class IIb surgery only at low surgical risk', () => {
  const url =
    'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';

  test('unknown surgical risk stops before the class and the repair technique', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'algorithm');
    const last = algorithm.locator('[data-dt-path] > .dt-card').last();
    for (const label of [
      'Established chronic and stable',
      'No — assessed, no independent indication',
      'Yes',
      'None of the three operations planned (including catheter-only)',
      'No',
      'No',
      'Yes',
    ])
      await answer(algorithm, label);
    await expect(last).toHaveAttribute('data-dt-node', 'low-risk');
    await answer(algorithm, 'No, or not known');
    await expect(last).toHaveAttribute('data-dt-node', 'not-low-risk');
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="valve-repair-candidate"]')).toHaveCount(0);

    await algorithm.locator('[data-dt-node="low-risk"]').getByRole('button', { name: 'Yes' }).click();
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="surgery-class-iib"] .dt-text')).toHaveText(
      'AV surgery may be considered',
    );
    await expect(last).toHaveAttribute('data-dt-node', 'valve-repair-candidate');
  });
});

test.describe('audit 05: HFpEF inconclusive exercise study', () => {
  test('an inconclusive exercise echo leads to RHC, and no result ends without a conclusion', async ({ page }) => {
    await page.goto('diastolic-function-and-filling-pressures/hfpef-diagnosis/');
    const algorithm = tree(page, 'hfpef-algorithm');
    const last = algorithm.locator('[data-dt-path] > .dt-card').last();
    await answer(algorithm, 'Adult outpatient or non-operative acute hospital assessment');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Assessment complete and no alternative diagnosis explains the findings');
    await answer(algorithm, 'Sinus rhythm — Figure 3 applicable');
    await answer(algorithm, 'Dyspnoea with LAP normal by rest echo');
    await answer(algorithm, 'Exercise echo inconclusive');
    await expect(last).toHaveAttribute('data-dt-node', 'rhc');
    await answer(algorithm, 'Not performed, inadequate or unresolved');
    await expect(last).toHaveAttribute('data-dt-node', 'no-result');
    await expect(last).toHaveClass(/dt-card--stop/);
    await expect(algorithm.locator('[data-dt-path] > [data-dt-node="non-cardiac"]')).toHaveCount(0);
  });
});

test.describe('SME #42: reviewed AS content retains recommendation classes without stale draft labels', () => {
  const url = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';

  test('reviewed recommendation retains class but no stale draft ribbon', async ({ page }) => {
    await page.goto(url);
    const algorithm = tree(page, 'algorithm');
    await answer(algorithm, 'No surgery planned (including catheter-only); severe AS confirmed');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Severe concordant high-gradient AS');
    await answer(algorithm, 'Yes');
    await answer(algorithm, 'Age <70 years and low surgical risk');
    const outcome = algorithm.locator('[data-dt-path] > .dt-card').last();
    await expect(outcome.locator('.dt-badge', { hasText: /^Class / })).toBeVisible();
    await expect(outcome.locator('.dt-badge--draft')).toHaveCount(0);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
  });

  test('whole reviewed algorithm omits stale draft labels', async ({ page }) => {
    await page.goto(url);
    const whole = page.locator('section#algorithm .fc-whole');
    const classes = whole.locator('.fc-class');
    await expect(classes).not.toHaveCount(0);
    await expect(whole.locator('.fc-draft')).toHaveCount(0);
  });
});

test('follow-up F01: otherwise unexplained low LVEF withholds routine surveillance', async ({ page }) => {
  await page.goto('valvular-heart-disease/aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/');
  const algorithm = tree(page, 'algorithm');
  await answer(algorithm, 'No surgery planned (including catheter-only); severe AS confirmed');
  await answer(algorithm, 'No');
  await answer(algorithm, 'Yes');
  await answer(algorithm, 'Yes');
  await expect(
    algorithm
      .locator('[data-dt-path] [data-dt-node="heart-team"]')
      .getByRole('button', { name: 'Asymptomatic patients only' }),
  ).toBeHidden();
});

test('follow-up F02: contradictory marker selections stop without a recommendation', async ({ page }) => {
  await page.goto(
    'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/',
  );
  const algorithm = tree(page, 'algorithm');
  await answer(algorithm, 'Established chronic and stable');
  await answer(algorithm, 'No independent cardiac surgery planned (including catheter-only treatment)');
  for (const label of [
    'No',
    'No',
    'Reliable resting SPAP ≤50 mmHg',
    'Yes',
    'No',
    'No (conflicting earlier answer: AF absent and resting SPAP ≤50 mmHg)',
  ])
    await answer(algorithm, label);
  await expect(algorithm.locator('[data-dt-path] > [data-dt-node="marker-conflict"]')).toBeVisible();
  await expect(algorithm.locator('[data-dt-path] > [data-dt-node="watchful-waiting"]')).toHaveCount(0);
});

test('follow-up F06: removed clinical text does not persist in a visual fade copy', async ({ page }) => {
  await page.goto('pericardial-disease/cardiac-tamponade/');
  const algorithm = tree(page, 'esc-management');
  await answer(algorithm, 'Yes, stable');
  await answer(algorithm, 'No, assessed and not suspected');
  await answer(algorithm, 'No, assessed and not suspected');
  await answer(algorithm, 'Less than 6 points');
  await answer(algorithm, 'Yes, established');
  const staleCopies = await algorithm.evaluate((root) => {
    root.querySelector<HTMLButtonElement>('[data-dt-path] [data-dt-node="stability"] [data-dt-choice="1"]')?.click();
    return root.querySelectorAll('.dt-ghost, [data-dt-path] [data-dt-node="postpone"]').length;
  });
  expect(staleCopies).toBe(0);
});
