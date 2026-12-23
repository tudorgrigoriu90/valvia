import { expect, test } from '@playwright/test';

const ph = 'pulmonary-hypertension-and-right-heart/echo-probability-of-ph/';
const homograft =
  'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/aortic/bioprosthetic/other/homograft/';

test('A20 keeps different PH measurement phases and purposes separate', async ({ page }) => {
  await page.goto(ph);
  await expect(page.locator('#adjunctive-signs')).toContainText('End-diastolic pulmonary regurgitation velocity');
  await expect(page.locator('#additional-signs')).toContainText('early-diastolic pulmonary regurgitation velocity');
  await expect(page.locator('#measurement-phase-and-purpose')).toContainText('LVEI of 1.15 alone does not');
  await expect(page.locator('#postcapillary')).toContainText('postcapillary PH phenotype');
  await expect(page.locator('#postcapillary .comparisons')).toHaveCount(0);
  await expect(page.locator('#how-to-use')).toContainText('at least two categories');
});

test('A22 supplemental and society provenance stay with the data in mixed catalogue and print', async ({ page }) => {
  await page.goto(homograft);
  await expect(
    page.locator('td [data-cell-provenance]').filter({ hasText: 'Primary study · SME reviewed 2026-12-23' }).first(),
  ).toBeVisible();
  await expect(
    page.locator('td [data-cell-provenance]').filter({ hasText: 'Society reference' }).first(),
  ).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(
    page.locator('td [data-cell-provenance]').filter({ hasText: 'Primary study · SME reviewed 2026-12-23' }).first(),
  ).toBeVisible();
  await expect(
    page.locator('td [data-cell-provenance]').filter({ hasText: 'Society reference' }).first(),
  ).toBeVisible();
  await page.goto('reference-and-methodology/units-and-indexation-conventions/');
  await expect(page.locator('#as-published')).toContainText('30 mm²');
  await expect(page.locator('#as-published')).toContainText('0.30 cm²');
  await page.goto('reference-and-methodology/about-the-sources/');
  await expect(page.locator('#sources')).toContainText('primary studies');
  await expect(page.locator('#review-status')).toContainText('draft changes may be published before clinical review');
});

test('wide reference tables scroll inside the mobile viewport rather than widening the document', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of [
    'aortic-disease/normal-aortic-dimensions/',
    'prosthetic-valves-and-valve-interventions/prosthetic-tricuspid-and-pulmonary-valves/',
    'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/aortic-stenosis-discordant-grading/',
  ]) {
    await page.goto(path);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await expect(page.locator('.table-scroll').first()).toBeVisible();
  }
});
