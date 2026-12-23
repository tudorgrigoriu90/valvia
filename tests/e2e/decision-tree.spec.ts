import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

// CH-112: ESC/EACTS 2025 Figure 11 as an interactive decision tree (progressive disclosure, backtracking, reset).

const LEAF = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const TITLE = 'Management of severe primary mitral regurgitation (ESC/EACTS 2025, Figure 11)';

/** Questions in the order the figure asks them on each side. */
const Q = {
  acuity: 'Established chronic, haemodynamically stable disease without suspected acute onset or deterioration?',
  pressure: 'Is resting SPAP established and clinically interpretable?',
  plan: 'Which independent cardiac operations are already planned?',
  symptoms: 'Symptoms?',
  lv: /^LVEF ≤60% or LV dilatation/,
  threeOf: 'At least 3 of the following?',
  afSpap: 'AF secondary to MR or SPAP at rest >50 mmHg?',
  la: /^Significant LA dilatation/,
  risk: 'High surgical risk according to the Heart Team?',
  teer: 'Anatomically suitable for TEER?',
  threeOfEligible: 'Low surgical risk and durable repair likely?',
  laEligible: 'Low surgical risk, at a Heart Valve Centre?',
};

const STABLE = 'Established chronic and stable';
const PRESSURE_LOW = 'Reliable resting SPAP ≤50 mmHg';
const AF_YES = 'Yes — AF attributable to MR confirmed';
const NO_PLAN = 'No independent cardiac surgery planned (including catheter-only treatment)';
const AF_SPAP_NO = 'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg';

const tree = (page: Page) => page.getByRole('list', { name: `${TITLE}: your path` });
const cards = (page: Page) => tree(page).locator('.dt-card');
const answer = async (page: Page, question: string | RegExp, label: string) => {
  await tree(page).getByRole('group', { name: question }).getByRole('button', { name: label, exact: true }).click();
};

test.beforeEach(async ({ page }) => {
  await page.goto(LEAF);
});

test('shows only the starting point and the first question at first', async ({ page }) => {
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).nth(0)).toContainText('Patient with severe primary mitral regurgitation');
  await expect(cards(page).nth(1)).toContainText(Q.acuity);
  await expect(tree(page)).not.toContainText('MV surgery');
  await expect(page.getByRole('button', { name: 'Start again' })).toBeDisabled();
});

test('reveals one question at a time and keeps answered questions with the chosen answer marked', async ({ page }) => {
  await answer(page, Q.acuity, STABLE);
  await answer(page, Q.plan, NO_PLAN);
  await answer(page, Q.symptoms, 'No');
  await expect(cards(page)).toHaveCount(5);
  await expect(cards(page).nth(4)).toContainText('LVEF ≤60% or LV dilatation');
  await expect(cards(page).nth(4)).toBeFocused();
  const symptoms = tree(page).getByRole('group', { name: Q.symptoms });
  await expect(symptoms.getByRole('button', { name: 'No', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(symptoms.getByRole('button', { name: 'Yes', exact: true })).toHaveAttribute('aria-pressed', 'false');

  await answer(page, Q.lv, 'No');
  await answer(page, Q.pressure, PRESSURE_LOW);
  await answer(page, Q.threeOf, 'No');
  await answer(page, Q.afSpap, AF_SPAP_NO);
  await answer(page, Q.la, 'No');
  await expect(cards(page)).toHaveCount(10);
  await expect(cards(page).last()).toContainText('Watchful waiting');
  await expect(cards(page).last()).toHaveAttribute('data-dt-state', 'end');
});

test('changing an earlier answer removes every later answer and shows the new branch', async ({ page }) => {
  await answer(page, Q.acuity, STABLE);
  await answer(page, Q.plan, NO_PLAN);
  await answer(page, Q.symptoms, 'No');
  await answer(page, Q.lv, 'No');
  await answer(page, Q.pressure, PRESSURE_LOW);
  await answer(page, Q.threeOf, 'No');
  await expect(cards(page)).toHaveCount(8);

  await answer(page, Q.symptoms, 'Yes');
  await expect(cards(page)).toHaveCount(5);
  await expect(cards(page).last()).toContainText(Q.risk);
  await expect(tree(page)).not.toContainText('LVEF ≤60%');

  await answer(page, Q.symptoms, 'No');
  await expect(cards(page)).toHaveCount(5);
  await expect(tree(page).getByRole('group', { name: Q.lv }).getByRole('button', { pressed: true })).toHaveCount(0);
});

test('Start again restores the first question without reloading the page', async ({ page }) => {
  await answer(page, Q.acuity, STABLE);
  await answer(page, Q.plan, NO_PLAN);
  await answer(page, Q.symptoms, 'Yes');
  await answer(page, Q.risk, 'No');
  await expect(cards(page).last()).toContainText('MV surgery (preferably repair)');
  await page.evaluate(() => {
    (window as unknown as { marker: boolean }).marker = true;
  });

  await page.getByRole('button', { name: 'Start again' }).click();
  await expect(cards(page)).toHaveCount(2);
  await expect(cards(page).last()).toContainText(Q.acuity);
  await expect(tree(page).getByRole('button', { pressed: true })).toHaveCount(0);
  expect(await page.evaluate(() => (window as unknown as { marker?: boolean }).marker)).toBe(true);
});

/** Every pathway of Figure 11 (checked against the guideline, p4673) and the box it ends in. */
const PATHWAYS: [[string | RegExp, string][], string, string | undefined][] = [
  [
    [
      [Q.symptoms, 'Yes'],
      [Q.risk, 'Yes'],
      [Q.teer, 'Yes'],
    ],
    'TEER',
    'Class IIa',
  ],
  [
    [
      [Q.symptoms, 'Yes'],
      [Q.risk, 'Yes'],
      [Q.teer, 'No'],
    ],
    'Other options',
    undefined,
  ],
  [
    [
      [Q.symptoms, 'Yes'],
      [Q.risk, 'No'],
    ],
    'MV surgery (preferably repair)',
    'Class I',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'Yes'],
    ],
    'MV surgery (preferably repair)',
    'Class I',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'Yes'],
      [Q.threeOfEligible, 'Yes'],
    ],
    'Surgical MV repair',
    'Class I',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'Yes'],
      [Q.threeOfEligible, 'No'],
      [Q.afSpap, AF_YES],
    ],
    'MV surgery (preferably repair) should be considered',
    'Class IIa',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'No'],
      [Q.afSpap, AF_YES],
    ],
    'MV surgery (preferably repair) should be considered',
    'Class IIa',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'No'],
      [Q.afSpap, AF_SPAP_NO],
      [Q.la, 'Yes'],
      [Q.laEligible, 'Yes'],
    ],
    'Surgical MV repair should be considered',
    'Class IIa',
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'No'],
      [Q.afSpap, AF_SPAP_NO],
      [Q.la, 'Yes'],
      [Q.laEligible, 'No'],
    ],
    'No recommendation from Valvia for LA dilatation outside these conditions',
    undefined,
  ],
  [
    [
      [Q.symptoms, 'No'],
      [Q.lv, 'No'],
      [Q.pressure, PRESSURE_LOW],
      [Q.threeOf, 'No'],
      [Q.afSpap, AF_SPAP_NO],
      [Q.la, 'No'],
    ],
    'Watchful waiting',
    undefined,
  ],
];

test('every pathway of the figure reaches its outcome with the class printed in the source', async ({ page }) => {
  for (const [steps, outcome, recommendationClass] of PATHWAYS) {
    await page.getByRole('button', { name: 'Start again' }).click({ force: true });
    await answer(page, Q.acuity, STABLE);
    await answer(page, Q.plan, NO_PLAN);
    for (const [question, label] of steps) await answer(page, question, label);
    const end = cards(page).last();
    await expect(end).toHaveAttribute('data-dt-state', 'end');
    await expect(end.locator('.dt-text')).toHaveText(outcome);
    if (recommendationClass === undefined) await expect(end.locator('.dt-badge:not(.dt-badge--draft)')).toHaveCount(0);
    else await expect(end.locator('.dt-badge:not(.dt-badge--draft)')).toHaveText(recommendationClass);
    await expect(cards(page)).toHaveCount(steps.length + 4);
  }
});

test('the whole algorithm stays available, collapsed, with the source link and caption', async ({ page }) => {
  const chart = page.getByRole('figure', { name: TITLE });
  const whole = chart.locator('details.fc-whole');
  await expect(whole).not.toHaveAttribute('open');
  await whole.getByText('Whole algorithm, all branches').click();
  await expect(whole.locator('.fc-outcome', { hasText: 'Watchful waiting' })).toBeVisible();
  await expect(chart.getByRole('link', { name: 'Open the original (opens in a new tab)' })).toHaveAttribute(
    'href',
    'https://doi.org/10.1093/eurheartj/ehaf194',
  );
  await expect(chart).toContainText('Redrawn by Valvia from');
});

test('fits a 360 px screen and passes axe at an outcome', async ({ page }) => {
  await answer(page, Q.acuity, STABLE);
  await answer(page, Q.plan, NO_PLAN);
  await page.setViewportSize({ width: 360, height: 780 });
  await answer(page, Q.symptoms, 'Yes');
  await answer(page, Q.risk, 'Yes');
  await answer(page, Q.teer, 'Yes');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  const box = await tree(page).getByRole('button', { name: 'Yes', exact: true }).first().boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(44);
  const results = await new AxeBuilder({ page })
    .include('.flowchart')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations).toEqual([]);
});

test('can be answered with the keyboard alone', async ({ page }) => {
  await answer(page, Q.acuity, STABLE);
  await answer(page, Q.plan, NO_PLAN);
  const yes = tree(page).getByRole('group', { name: Q.symptoms }).getByRole('button', { name: 'Yes', exact: true });
  await yes.focus();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(cards(page).last()).toContainText('LVEF ≤60% or LV dilatation');
  await expect(cards(page).last()).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(cards(page).last()).toContainText('MV surgery (preferably repair)');
});

test('two algorithms on one page keep their own answers', async ({ page }) => {
  await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-diagnostic-criteria/');
  const nve = page.locator('section#nve-algorithm [data-dt-path] > .dt-card');
  const pve = page.locator('section#pve-algorithm [data-dt-path] > .dt-card');
  const nveStart = await nve.count();
  const pveStart = await pve.count();
  await nve.last().locator('[data-dt-choice="0"]').click();
  await expect(nve).not.toHaveCount(nveStart);
  await expect(pve).toHaveCount(pveStart);
  await expect(page.locator('section#pve-algorithm [aria-pressed="true"]')).toHaveCount(0);
  await page.locator('section#nve-algorithm').getByRole('button', { name: 'Start again' }).click();
  await expect(nve).toHaveCount(nveStart);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('shows the whole static flowchart instead of the tree', async ({ page }) => {
    const chart = page.getByRole('figure', { name: TITLE });
    await expect(chart.locator('[data-decision-tree]')).toBeHidden();
    await expect(chart.locator('.fc-outcome', { hasText: 'Watchful waiting' })).toBeVisible();
    await expect(chart.locator('.fc-outcome', { hasText: 'TEER' })).toBeVisible();
  });
});
