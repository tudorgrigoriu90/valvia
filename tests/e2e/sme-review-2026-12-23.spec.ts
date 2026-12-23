import { expect, test } from '@playwright/test';

const CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';

test('SME #13 review is scoped to the approved supplemental cohorts and no clinical thresholds', async ({ page }) => {
  await page.goto(CATALOGUE + 'mitral/bioprosthetic/medtronic/hancock-ii/');
  await expect(page.locator('.review-status')).toContainText('Supplemental study observations reviewed by SME');
  await expect(page.locator('tbody')).toContainText('SME reviewed · Study observation');
  await expect(page.getByText(/Supplemental study observations, not society-endorsed normal values/)).toBeVisible();
  await page.goto(CATALOGUE + 'aortic/bioprosthetic/other/homograft/');
  await expect(page.locator('tbody')).toContainText('SME reviewed · Study observation');
  await page.goto(CATALOGUE + 'aortic/bioprosthetic/edwards/magna-ease-3300tfx/');
  await expect(page.locator('.review-status')).toContainText('Not yet clinically reviewed');
});

test('SME approvals apply to unchanged content, not the new independent-audit corrections', async ({ page }) => {
  await page.goto('chamber-size-and-function/left-ventricle/lv-wall-thickness-mass-and-geometry/');
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
  await page.goto('chamber-size-and-function/right-ventricle/rv-dimensions/');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
  await page.goto(
    'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/',
  );
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});
