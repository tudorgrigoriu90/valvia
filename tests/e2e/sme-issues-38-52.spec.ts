import { expect, test } from '@playwright/test';
const asPath = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/';
const arPath = 'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/';
const mrPath = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/';

test('approved topic hides page/site draft ribbon but retains review date and site disclaimer', async ({ page }) => {
  await page.goto(`${arPath}tavi-for-aortic-regurgitation/`);
  await expect(page.locator('.review-banner')).toHaveCount(0);
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-22');
  await expect(page.locator('#tavi-ar .checklist li')).toHaveCount(4);
  await page.goto(`${asPath}asymptomatic-severe-as/`);
  await expect(page.locator('.review-banner')).toBeVisible();
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('source discrepancies appear once at the top and retain row markers', async ({ page }) => {
  for (const slug of [
    'classical-low-flow-low-gradient-as',
    'paradoxical-low-flow-low-gradient-as',
    'asymptomatic-severe-as',
  ]) {
    await page.goto(`${asPath}${slug}/`);
    await expect(page.locator('.comparisons')).toHaveCount(1);
    await expect(page.locator('section.block .comparisons')).toHaveCount(0);
    await expect(page.locator('.comparisons')).toContainText('ESC');
  }
  await page.goto(`${asPath}classical-low-flow-low-gradient-as/`);
  const overview = page.locator('.comparisons');
  await expect(overview).toContainText('ESC cut-off values preferred');
  await expect(overview.locator('dd').filter({ hasText: '≤ 1 cm²' })).toHaveCount(1);
});

test('SMR context does not show a false discrepancy and retains single-predictor source list', async ({ page }) => {
  await page.goto(`${mrPath}ventricular-secondary-mr-severity-grading/`);
  await expect(page.locator('.comparisons')).toHaveCount(0);
  await expect(page.locator('[data-comparison-context]')).toContainText('0.3 cm²');
  await page.goto(`${mrPath}secondary-mr-intervention-criteria/`);
  await expect(page.locator('#teer-outcome-criteria li')).toHaveCount(11);
  await expect(page.locator('#other-table-7-criteria')).toContainText('without a weighted score');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('ESC AR Figure 4 includes modality-specific values and remains a reference overview', async ({ page }) => {
  await page.goto(`${arPath}aortic-regurgitation-severity-grading/`);
  await expect(page.locator('#esc-severe-ar-quantitative')).toContainText('40');
  await expect(page.locator('#esc-severe-ar-quantitative')).toContainText('CMR');
  const chart = page.locator('#esc-ar-imaging-overview');
  await expect(chart.locator('[data-dt-path]')).toContainText('Evaluate LV impact');
  await expect(chart.locator('[data-dt-path] [data-dt-choice]')).toHaveCount(0);
});
