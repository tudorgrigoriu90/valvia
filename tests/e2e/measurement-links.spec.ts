import { expect, test } from '@playwright/test';
import { approvedAtlas } from '../../site/lib/tte-atlas';
const approved = approvedAtlas();
const prefix = 'chamber-size-and-function/';
for (const [path, id, method] of [
  ['left-ventricle/lv-dimensions-and-volumes/', 'p-lvedd', 'lvedd-2d-plax-adult'],
  ['left-atrium/', 'p-la-volume-index', 'lavi-biplane-adult'],
  ['right-ventricle/rv-systolic-function/', 'ase-2025-grading--tapse--1', 'tapse-mmode-adult'],
] as const) {
  test('contextual measurement and exact reverse anchor ' + method, async ({ page }) => {
    await page.goto(prefix + path + '#' + id);
    const link = page.locator('#' + id + ' [data-measure-reference]');
    await expect(link).toBeVisible();
    if (approved) {
      await expect(link).toContainText('How to measure');
      await expect(link).not.toContainText('pending clinical validation');
    } else await expect(link).toContainText('pending clinical validation');
    await link.click();
    await expect(page).toHaveURL(new RegExp('measurement-atlas/' + method + '/\\?from='));
    if (approved) await expect(page.locator('.review-banner')).toHaveCount(0);
    else await expect(page.locator('.review-banner')).toBeVisible();
    const related = page.getByRole('region', { name: 'Related reference values' });
    await expect(related.locator('[data-related-reference]')).toHaveAttribute('href', new RegExp('#' + id + '$'));
    await related.getByRole('link', { name: 'Return to reference' }).click();
    await expect(link).toBeFocused();
    if (method === 'tapse-mmode-adult') await expect(page.locator('#p-tapse [data-measure-reference]')).toHaveCount(0);
  });
}
test('paediatric or unestablished method scope never links to the adult measurement', async ({ page }) => {
  await page.goto('cardio-oncology/baseline-and-surveillance-echo-parameters/#children-la-volume');
  await expect(page.locator('#children-la-volume [data-measure-reference]')).toHaveCount(0);
});
