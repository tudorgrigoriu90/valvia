import { expect, test, type Locator, type Page } from '@playwright/test';

const PH = 'pulmonary-hypertension-and-right-heart/echo-probability-of-ph/';
const TAMPONADE = 'pericardial-disease/cardiac-tamponade/';
const EFFUSION = 'pericardial-disease/pericardial-effusion/';
const tree = (page: Page, block: string): Locator => page.locator(`section#${block} [data-decision-tree]`);
const last = (algorithm: Locator): Locator => algorithm.locator('[data-dt-path] > .dt-card').last();
const card = (algorithm: Locator, node: string): Locator =>
  algorithm.locator(`[data-dt-path] > [data-dt-node="${node}"]`);
const answer = async (algorithm: Locator, label: string) =>
  last(algorithm).getByRole('button', { name: label, exact: true }).click();
const absent = 'No, assessed and absent';
const causeAbsent = 'No, assessed and not suspected';

test('B02: 3.1 m/s intermediate PH probability is independent from urgent or unestablished clinical assessment', async ({
  page,
}) => {
  await page.goto(PH);
  const algorithm = tree(page, 'algorithm');
  await answer(algorithm, '2.9–3.4');
  await answer(algorithm, 'No');
  await expect(card(algorithm, 'intermediate')).toBeVisible();
  await expect(last(algorithm)).toContainText('syncope');
  await answer(algorithm, absent);
  await answer(algorithm, 'No');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'echo-follow-up');
  await expect(last(algorithm)).toContainText('Class IIa');
  await expect(last(algorithm)).toContainText('PH centre assessment');
  await card(algorithm, 'urgency-intermediate').getByRole('button', { name: 'Yes, any warning sign' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'urgent-assessment');
  await expect(last(algorithm)).toContainText('inpatient work-up');
  await expect(last(algorithm)).toContainText('RHC is not automatically indicated');
  await expect(card(algorithm, 'echo-follow-up')).toHaveCount(0);
  await expect(card(algorithm, 'intermediate')).toBeVisible();
  await card(algorithm, 'urgency-intermediate')
    .getByRole('button', { name: 'No acute warning signs, but RV dysfunction or elevated cardiac biomarkers' })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'immediate-ph-centre');
  await card(algorithm, 'urgency-intermediate').getByRole('button', { name: 'Not established' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'urgency-unresolved-stop');
  await expect(card(algorithm, 'urgent-assessment')).toHaveCount(0);
});

test('B02: unmeasurable TRV and prior PE never establish reassuring follow-up', async ({ page }) => {
  await page.goto(PH);
  const algorithm = tree(page, 'algorithm');
  await answer(algorithm, '≤2.8 or not measurable');
  await answer(algorithm, 'No');
  await answer(algorithm, 'Yes, any warning sign');
  await expect(card(algorithm, 'low')).toBeVisible();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'urgent-assessment');
  await card(algorithm, 'urgency-low').getByRole('button', { name: absent }).click();
  await answer(algorithm, 'Yes');
  await answer(algorithm, 'Yes');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'cteph-assessment');
  await expect(last(algorithm)).toContainText('V/Q');
  await expect(last(algorithm)).toContainText('PH centre');
  await expect(card(algorithm, 'echo-follow-up')).toHaveCount(0);
  await expect(page.locator('#cteph-workup')).toContainText('newly diagnosed PH');
  await expect(page.locator('#urgency-independent-of-probability')).toContainText('Do not wait');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('B03: purulent disease and bleeding override low-score deferral; unknown causes do not reach score', async ({
  page,
}) => {
  await page.goto(TAMPONADE);
  const algorithm = tree(page, 'esc-management');
  await answer(algorithm, 'Yes, stable');
  await answer(algorithm, 'Yes, suspected');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'purulent-drainage');
  await expect(last(algorithm)).toContainText('surgical drainage is recommended');
  await card(algorithm, 'purulent-cause').getByRole('button', { name: causeAbsent }).click();
  await answer(algorithm, 'Yes, suspected');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'bleeding-assessment');
  await expect(last(algorithm)).toContainText('including surgery');
  await card(algorithm, 'bleeding-cause').getByRole('button', { name: 'Not established' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'cause-unresolved');
  await expect(card(algorithm, 'high-risk')).toHaveCount(0);
  await expect(card(algorithm, 'postpone')).toHaveCount(0);
});

test('B03: the low-score path does not recommend default medication for a non-inflammatory effusion', async ({
  page,
}) => {
  await page.goto(TAMPONADE);
  const algorithm = tree(page, 'esc-management');
  for (const choice of ['Yes, stable', causeAbsent, causeAbsent, 'Less than 6 points']) await answer(algorithm, choice);
  await answer(algorithm, absent);
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'postpone-non-inflammatory');
  await expect(last(algorithm)).toContainText('anti-inflammatory therapy is not recommended');
  await card(algorithm, 'inflammation').getByRole('button', { name: 'Not established' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'inflammation-unresolved');
  await card(algorithm, 'inflammation').getByRole('button', { name: 'Yes, established' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'postpone');
  await expect(last(algorithm)).toContainText('established inflammation');
  await card(algorithm, 'purulent-cause').getByRole('button', { name: 'Yes, suspected' }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'purulent-drainage');
  await expect(card(algorithm, 'postpone')).toHaveCount(0);
  await expect(algorithm.locator('.dt-ghost')).toHaveCount(0);
});

test('B11: regional and low-pressure caveats visible on both direct topic links', async ({ page }) => {
  await page.goto(TAMPONADE + '#signs');
  await expect(page.locator('#signs')).toContainText('normal-sized IVC cannot exclude');
  await expect(page.locator('#signs')).toContainText('absence of RV collapse');
  await expect(page.locator('#atypical-signs')).toContainText('urgent clinical reassessment');
  await expect(page.locator('#atypical-signs')).toContainText('TEE');
  await page.goto(EFFUSION + '#method');
  await expect(page.locator('#method')).toContainText('loculated collection does not exclude');
  await expect(page.locator('#regional-compression')).toContainText('Postoperative hypotension with poor TTE windows');
  await expect(page.locator('#regional-compression')).toContainText('TEE');
});

test.describe('B02/B03 static and print', () => {
  test.use({ javaScriptEnabled: false });
  test('static source figures keep the urgent caveats alongside every disposition', async ({ page }) => {
    await page.goto(PH);
    await page.emulateMedia({ media: 'print' });
    const phWhole = page.locator('#algorithm .fc-whole');
    await expect(phWhole).toContainText('Clinical warning signs requiring immediate assessment?');
    await expect(phWhole).toContainText('Immediate assessment and inpatient work-up');
    await expect(phWhole).toContainText('PH centre assessment');
    await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
    await page.goto(TAMPONADE);
    const whole = page.locator('#esc-management .fc-whole');
    await expect(whole).toContainText('Suspected purulent pericarditis?');
    await expect(whole).toContainText('Urgent specialist assessment of pericardial bleeding');
    await expect(whole).toContainText('no default anti-inflammatory therapy');
    await expect(whole).not.toContainText('Postpone pericardiocentesis; empiric anti-inflammatory therapy');
    await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  });
});
