import { expect, test, type Page } from '@playwright/test';

const V = 'valvular-heart-disease/';
const AR = V + 'aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';
const AS = V + 'aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';
const MR = V + 'mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const TR = V + 'tricuspid-valve-disease/tr-intervention-thresholds/';
const path = (page: Page) => page.locator('#algorithm [data-dt-path] > .dt-card');
const card = (page: Page, id: string) => page.locator('#algorithm [data-dt-path] [data-dt-node="' + id + '"]');
async function select(page: Page, ...choices: string[]) {
  for (const choice of choices) await path(page).last().getByRole('button', { name: choice, exact: true }).click();
}

test('C02 independently planned mitral surgery in severe AR and CABG together retain the indication', async ({
  page,
}) => {
  await page.goto(AR);
  await select(
    page,
    'Established chronic and stable',
    'No — assessed, no independent indication',
    'Yes',
    'CABG and another valve surgery planned',
    'No — assessed',
  );
  await expect(card(page, 'concomitant-cabg-valve')).toContainText('Class I');
  await expect(card(page, 'concomitant-cabg-valve')).toContainText('Level C');
  await expect(card(page, 'concomitant-cabg-valve')).not.toContainText('Not yet clinically reviewed');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'concomitant-review');
  await card(page, 'concomitant-surgery')
    .getByRole('button', { name: 'None of the three operations planned (including catheter-only)', exact: true })
    .click();
  await select(page, 'No', 'No', 'No', 'No symptoms and preserved exercise capacity documented');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'follow-up');
  await card(page, 'concomitant-surgery')
    .getByRole('button', { name: 'No qualifying operation confirmed; plans uncertain', exact: true })
    .click();
  await select(page, 'No — assessed');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'concomitant-review');
  await expect(card(page, 'follow-up')).toHaveCount(0);
});

test('C02 severe versus moderate AS with independent CABG or another valve operation', async ({ page }) => {
  await page.goto(AS);
  await select(page, 'CABG planned', 'Confirmed severe AS');
  await expect(path(page).last()).toContainText('Class I');
  await expect(path(page).last()).toContainText('Level C');
  await card(page, 'as-cabg-aorta')
    .getByRole('button', { name: 'Confirmed moderate AS in normal flow', exact: true })
    .click();
  await expect(path(page).last()).toContainText('Class IIa');
  await card(page, 'operation-plan')
    .getByRole('button', { name: 'CABG and another valve surgery planned', exact: true })
    .click();
  await select(page, 'Confirmed severe AS');
  await expect(path(page).last()).toContainText('Recommendation Tables 5 and 11');
  await card(page, 'operation-plan')
    .getByRole('button', { name: 'No surgery planned (including catheter-only); severe AS confirmed', exact: true })
    .click();
  await select(
    page,
    'No',
    'No',
    'No — no qualifying fall (including exactly 20 mmHg)',
    'Yes',
    'Severe high-gradient AS',
    'No',
    'No qualifying BP fall and surveillance appropriate',
  );
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'surveillance');
});

test('C02 severe primary MR with independently planned AVR cannot lead to watchful waiting', async ({ page }) => {
  await page.goto(MR);
  await select(page, 'Established chronic and stable', 'Another valve surgery planned');
  await expect(path(page).last()).toContainText('Class I');
  await expect(path(page).last()).toContainText('Level C');
  await card(page, 'operation-plan')
    .getByRole('button', {
      name: 'No independent cardiac surgery planned (including catheter-only treatment)',
      exact: true,
    })
    .click();
  await select(
    page,
    'No',
    'No',
    'Reliable resting SPAP ≤50 mmHg',
    'No',
    'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg',
    'No',
  );
  await expect(path(page).last()).toContainText('Watchful waiting');
  await card(page, 'operation-plan')
    .getByRole('button', { name: 'No qualifying operation confirmed; plans uncertain', exact: true })
    .click();
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'mr-plan-review');
});

test('C05 moderate TR with and without independently planned left-sided surgery', async ({ page }) => {
  await page.goto(TR);
  await select(page, 'No', 'Mild or moderate TR');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'isolated-review');
  await expect(card(page, 'tv-surgery')).toHaveCount(0);
  await card(page, 'left-sided').getByRole('button', { name: 'Yes', exact: true }).click();
  await select(page, 'Moderate primary or secondary TR');
  await expect(path(page).last()).toContainText('Class IIa');
  await expect(path(page).last()).not.toContainText('Not yet clinically reviewed');
  await card(page, 'left-sided').getByRole('button', { name: 'No', exact: true }).click();
  await select(page, 'Severe secondary TR', 'No', 'No', 'Yes', 'No');
  await expect(
    path(page).last().getByRole('button', {
      name: 'High risk, severe symptomatic TR despite optimal treatment; no severe RV dysfunction or pre-capillary PH',
    }),
  ).toBeHidden();
  await select(page, 'Not all conditions met or uncertain');
  await expect(path(page).last()).toHaveAttribute('data-dt-node', 'heart-team-review');
});
