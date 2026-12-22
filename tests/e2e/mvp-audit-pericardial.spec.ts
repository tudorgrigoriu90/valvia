import { expect, test, type Locator, type Page } from '@playwright/test';

const PERI = 'pericardial-disease/pericarditis-and-myopericarditis/';
const CONSTRICTION = 'pericardial-disease/constriction-vs-restriction/';
const tree = (page: Page, block: string): Locator => page.locator(`section#${block} [data-decision-tree]`);
const last = (algorithm: Locator): Locator => algorithm.locator('[data-dt-path] > .dt-card').last();
const card = (algorithm: Locator, node: string): Locator =>
  algorithm.locator(`[data-dt-path] > [data-dt-node="${node}"]`);
const answer = async (algorithm: Locator, label: string) =>
  last(algorithm).getByRole('button', { name: label, exact: true }).click();

test('C04: subacute onset is a major flag, anticoagulation requires explicit review, unknown history cannot reassure', async ({
  page,
}) => {
  await page.goto(PERI + '#pericarditis-algorithm');
  const algorithm = tree(page, 'pericarditis-algorithm');
  await expect(last(algorithm)).toContainText('subacute onset');
  await expect(last(algorithm)).toContainText('oral anticoagulant therapy');
  await answer(algorithm, 'Major acute red flag or other Table 7 high-risk feature present');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'admission');
  await card(algorithm, 'high-risk-features')
    .getByRole('button', { name: 'Minor acute red flag present, no major or other high-risk feature', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'minor-risk');
  await expect(last(algorithm)).toContainText('Do not select routine outpatient care');
  await expect(card(algorithm, 'admission')).toHaveCount(0);
  await card(algorithm, 'high-risk-features')
    .getByRole('button', { name: 'Incomplete or uncertain', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'risk-incomplete');
  await expect(card(algorithm, 'outpatient-follow-up')).toHaveCount(0);
  await card(algorithm, 'high-risk-features')
    .getByRole('button', { name: 'No red flags or intermediate/high-risk features, assessment complete', exact: true })
    .click();
  await expect(card(algorithm, 'outpatient-follow-up')).toContainText('within 1–2 weeks');
  await answer(algorithm, 'Yes, with reassessment confirming no new risk features');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'outpatient-treatment');
  await card(algorithm, 'response')
    .getByRole('button', { name: 'No improvement after at least one week of aspirin/NSAID', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'admission');
  await expect(card(algorithm, 'outpatient-treatment')).toHaveCount(0);
});

test('C06: advanced or deteriorating constriction does not wait 3–6 months; stable inflammation may be monitored', async ({
  page,
}) => {
  await page.goto(CONSTRICTION + '#esc-constriction');
  const algorithm = tree(page, 'esc-constriction');
  await answer(algorithm, 'Yes');
  await answer(algorithm, 'Yes, advanced or deteriorating disease');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'prompt-specialist');
  await expect(last(algorithm)).toContainText('without waiting');
  await expect(card(algorithm, 'anti-inflammatory')).toHaveCount(0);
  await card(algorithm, 'clinical-stability')
    .getByRole('button', { name: 'No, clinically stable after assessment', exact: true })
    .click();
  await answer(algorithm, 'Yes, potentially reversible inflammatory constriction');
  await expect(card(algorithm, 'anti-inflammatory')).toContainText('not a mandatory waiting period');
  await answer(algorithm, 'No, clinically stable');
  await answer(algorithm, 'Stable, improving but trial still ongoing');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'continued-monitoring');
  await card(algorithm, 'monitoring').getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'prompt-specialist');
  await expect(card(algorithm, 'continued-monitoring')).toHaveCount(0);
  await card(algorithm, 'pericarditis')
    .getByRole('button', { name: 'No inflammation, symptomatic chronic constriction', exact: true })
    .click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'pericardiectomy');
  await expect(last(algorithm)).toContainText('myocardial involvement');
  await expect(last(algorithm)).toContainText('renal dysfunction');
  await expect(last(algorithm)).toContainText('radiation');
});

test.describe('C04/C06 static and print', () => {
  test.use({ javaScriptEnabled: false });
  test('static source figures retain acute and deterioration safeguards alongside outcomes and the draft status', async ({
    page,
  }) => {
    await page.emulateMedia({ media: 'print' });
    await page.goto(PERI);
    const peri = page.locator('#pericarditis-algorithm .fc-whole');
    await expect(peri).toContainText('subacute onset');
    await expect(peri).toContainText('oral anticoagulant therapy');
    await expect(peri).toContainText('Explicit clinical risk review');
    await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
    await page.goto(CONSTRICTION);
    const flow = page.locator('#esc-constriction .fc-whole');
    await expect(flow).toContainText('Prompt specialist and surgical assessment');
    await expect(flow).toContainText('not a mandatory waiting period');
    await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  });
});
