import { expect, test } from '@playwright/test';

// TS-04.3.5: society filter, persisted on the device.
const LEAF = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/';

test('filters values by society and remembers the choice', async ({ page }) => {
  await page.goto(LEAF);
  const filter = page.getByRole('group', { name: 'Show values from' });
  await expect(filter.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true');
  const eroaSevere = page
    .getByRole('table', { name: 'Quantitative grading of chronic MR' })
    .getByRole('row', { name: /^EROA\b/ })
    .locator('.value')
    .last();
  await expect(eroaSevere).toBeVisible();
  await filter.getByRole('button', { name: 'ESC/EACVI' }).click();
  await expect(eroaSevere).toBeHidden();
  await page.reload();
  await expect(
    page.getByRole('group', { name: 'Show values from' }).getByRole('button', { name: 'ESC/EACVI' }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('group', { name: 'Show values from' }).getByRole('button', { name: 'ASE' }).click();
  await expect(eroaSevere).toBeVisible();
  await page.getByRole('group', { name: 'Show values from' }).getByRole('button', { name: 'All' }).click();
});

// TS-04.1.3: society badges carry the issuers as text (never colour alone) and a description for assistive technology.
test('labels each source with a society badge in text', async ({ page }) => {
  await page.goto(LEAF);
  const badge = page.locator('.source-chip summary .society-badge').first();
  await expect(badge).toHaveText('ASE');
  await expect(badge).toHaveAttribute('data-tone', 'ase');
  await expect(badge).toHaveAccessibleName('Issued by ASE');
});

test('marks joint ESC-family and ASE documents as joint', async ({ page }) => {
  await page.goto('chamber-size-and-function/left-atrium/');
  const badge = page.locator('.source-chip summary .society-badge', { hasText: 'ASE/EACVI' }).first();
  await expect(badge).toHaveAttribute('data-tone', 'joint');
  await expect(badge).toHaveAccessibleName('Joint document issued by ASE and EACVI');
});

// Audit 16: the filter governs whole sections (notes, algorithms, jump links), not only the numbers.
test('filters whole sections by society and explains an empty page with a Show all action', async ({ page }) => {
  await page.goto('diastolic-function-and-filling-pressures/diastolic-dysfunction-grading/');
  const filter = page.getByRole('group', { name: 'Show values from' });
  await expect(page.locator('section#lap-algorithm')).toBeVisible();
  await filter.getByRole('button', { name: /ESC\/EACVI/ }).click();
  await expect(page.locator('section#lap-algorithm')).toBeHidden();
  for (const link of await page.locator('.jump-menu a[href="#lap-algorithm"]').all()) await expect(link).toBeHidden();
  const empty = page.locator('[data-society-empty="esc"]');
  await expect(empty).toBeVisible();
  await expect(empty).toContainText('No ESC/EACVI content on this page');
  await empty.getByRole('button', { name: 'Show all' }).click();
  await expect(page.locator('section#lap-algorithm')).toBeVisible();
  await expect(filter.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true');
});

test('the HFpEF page filters the ASE pathway separately from the ESC/ERS context note', async ({ page }) => {
  await page.goto('diastolic-function-and-filling-pressures/hfpef-diagnosis/');
  const filter = page.getByRole('group', { name: 'Show values from' });
  await filter.getByRole('button', { name: /ESC\/EACVI/ }).click();
  await expect(page.locator('#hfpef-algorithm')).toBeHidden();
  await expect(page.locator('#invasive-pressure-flow-esc')).toBeVisible();
  await filter.getByRole('button', { name: /^All/ }).click();
  await expect(page.locator('#hfpef-algorithm')).toBeVisible();
});

test('a section citing both societies stays, showing only the chosen society’s values', async ({ page }) => {
  await page.goto(LEAF);
  const filter = page.getByRole('group', { name: 'Show values from' });
  await filter.getByRole('button', { name: /ASE/ }).last().click();
  await expect(page.getByRole('table', { name: 'Quantitative grading of chronic MR' })).toBeVisible();
  await expect(page.locator('[data-society-empty="ase"]')).toBeHidden();
  await filter.getByRole('button', { name: /^All/ }).click();
});
