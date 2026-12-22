import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const open = async (page: Page) => {
  await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#timing');
  const tree = page.locator('#timing [data-parallel-tree]');
  await expect(tree).toBeVisible();
  return tree;
};

test('requires explicit selection and sufficient assessment before surveillance', async ({ page }) => {
  const tree = await open(page);
  const none = tree.getByRole('checkbox', { name: 'None of the above' });
  await expect(none).not.toBeChecked();
  await tree.getByRole('button', { name: 'Continue' }).click();
  await expect(tree.getByRole('status')).toContainText('Select at least one');
  await none.check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const panel = tree.locator('[data-parallel-panel="other-surgical-indication"]');
  const surveillance = panel.locator('[data-dt-path] [data-dt-node="surveillance"]');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'Unsure', exact: true }).click();
  await expect(panel.locator('[data-dt-path]')).toContainText('Assessment incomplete');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(panel.locator('[data-dt-path]')).toContainText('Early PVE within six months');
  await expect(surveillance).toHaveCount(0);
  await panel.getByRole('button', { name: 'No', exact: true }).click();
  await expect(surveillance).toContainText('Medical management and close surveillance');
  await expect(surveillance).toContainText('Valvia adaptation');
  await expect(surveillance).not.toContainText('Class');
  await expect(page.getByRole('link', { name: /Recommendation Table 19/ })).toBeVisible();

  await tree.getByRole('checkbox', { name: 'Uncontrolled infection' }).check();
  await expect(none).not.toBeChecked();
  await expect(surveillance).toHaveCount(0);
  await expect(panel).not.toBeVisible();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const infection = tree.locator('[data-parallel-panel="local-complications"]');
  await expect(infection.locator('[data-dt-path]')).toContainText('despite cleared blood cultures');
  await infection.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(infection.locator('[data-dt-path] [data-dt-node="urgent-class-i"]')).toBeVisible();
  await tree.getByRole('button', { name: 'Start again' }).click();
  await expect(tree.locator('[data-parallel-panel]:visible')).toHaveCount(0);
  await expect(tree.locator('input:checked')).toHaveCount(0);
  await expect(tree.getByRole('checkbox').first()).toBeFocused();
});

test('can independently follow coexisting indications and keep emergency first', async ({ page }, testInfo) => {
  const tree = await open(page);
  const hf = tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' });
  const embolism = tree.getByRole('checkbox', { name: 'High risk of embolism or established embolism' });
  await hf.focus();
  await hf.press('Space');
  await embolism.check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hfPanel = tree.locator('[data-parallel-panel="shock"]');
  const embolismPanel = tree.locator('[data-parallel-panel="emboli-despite-therapy"]');
  const hfPath = hfPanel.locator('[data-dt-path]');
  await hfPath.getByRole('button', { name: 'No', exact: true }).click();
  const tolerance = hfPath.locator('[data-dt-node="haemodynamic-tolerance"]');
  await expect(tolerance).toContainText('without symptomatic HF');
  await tolerance.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(hfPath.locator('[data-dt-node="urgent-class-i"]')).toBeVisible();
  await hfPath.locator('[data-dt-node="shock"]').getByRole('button', { name: 'Yes', exact: true }).click();
  const results = tree.locator('[data-parallel-results] > li');
  await expect(results.first()).toContainText('Emergency surgery');
  await embolismPanel.locator('[data-dt-path]').getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results).toHaveCount(2);
  await expect(results.first()).toContainText('Emergency surgery');
  await expect(results.last()).toContainText('Urgent surgery');
  await expect(results.first()).toContainText('Not yet clinically reviewed');
  await expect(hfPath.locator('[data-dt-node="emergency-surgery"]')).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('ie-parallel-results.png'), fullPage: true });
  const axe = await new AxeBuilder({ page }).include('#timing').analyze();
  expect(axe.violations).toEqual([]);
  await embolism.uncheck();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('Emergency surgery');
  await tree.getByRole('checkbox', { name: 'None of the above' }).check();
  await expect(hf).not.toBeChecked();
  await expect(results).toHaveCount(0);
  await expect(tree.getByRole('status')).toContainText('Earlier positive features');
  await tree.getByRole('button', { name: 'Continue' }).click();
  await expect(hfPanel).not.toBeVisible();
  await expect(tree.locator('[data-dt-path] [data-dt-node="emergency-surgery"]')).toHaveCount(0);
  await page.getByText('Whole algorithm, all branches', { exact: true }).click();
  await expect(page.locator('#timing [data-dt-whole]')).toContainText('Valvia adaptation');
  await expect(page.locator('#timing [data-dt-whole]')).toContainText('None of the above');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
});
