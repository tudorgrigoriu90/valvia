import { expect, test } from '@playwright/test';

test('C03: Table 19 is independent of organisms, other panels and neurological qualifications', async ({ page }) => {
  await page.goto('valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#timing');
  const tree = page.locator('#timing [data-parallel-tree]');
  const check = tree.locator('[data-parallel-panel="early-pve-check"] [data-dt-path]');
  const results = tree.locator('[data-parallel-results] > li');
  const early = check.getByRole('button', { name: 'Confirmed surgical PVE within six months of valve surgery' });
  await expect(check).toBeVisible();
  await tree.getByRole('checkbox', { name: 'Possible S. aureus or non-HACEK Gram-negative IE' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const organism = tree.locator('[data-parallel-panel="pve-status"] [data-dt-path]');
  await organism.getByRole('button', { name: 'Yes', exact: true }).click();
  await organism.getByRole('button', { name: 'S. aureus', exact: true }).click();
  await expect(results.first()).toContainText('Class IIa');
  await early.click(); // Three months after surgical valve replacement.
  await expect(results).toHaveCount(2);
  await expect(results.first()).toContainText('Early surgical PVE');
  await expect(results.first()).toContainText('Class I · Level C');
  await expect(results.first()).not.toContainText('Not yet clinically reviewed');
  await expect(results.first()).toContainText('timing not specified by Table 19');
  await expect(results.last()).toContainText('Class IIa');
  await organism.getByRole('button', { name: 'Non-HACEK Gram-negative organism', exact: true }).click();
  await expect(results.first()).toContainText('Early surgical PVE');
  await organism.getByRole('button', { name: 'Neither', exact: true }).click();
  await expect(results.first()).toContainText('Early surgical PVE');
  await tree.getByRole('radio', { name: 'Intracranial haemorrhage' }).check();
  await expect(results.first()).toContainText('No fixed deadline');
  await tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hf = tree.locator('[data-parallel-panel="shock"] [data-dt-path]');
  await hf.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results.first()).toContainText('Emergency surgery indication');
  await expect(results.nth(1)).toContainText('Early surgical PVE');

  // Nine months, unknown, native and transcatheter-only history never assign the early surgical PVE class.
  for (const [label, expected] of [
    ['Confirmed surgical PVE more than six months after surgery', 'Early surgical PVE indication not established'],
    ['PVE status or surgical timing unknown', 'Surgical PVE status or timing unresolved'],
    ['Confirmed native valve endocarditis (no PVE)', 'Early surgical PVE indication not established'],
    ['Transcatheter prosthesis only', 'Transcatheter PVE — additional specialist assessment required'],
  ] as const) {
    await check.getByRole('button', { name: label, exact: true }).click();
    await expect(results.first()).toContainText('Emergency surgery indication');
    await expect(results.filter({ hasText: expected })).toHaveCount(1);
    await expect(check.locator('[data-dt-node="early-pve-class-i"]')).toHaveCount(0);
    await expect(check.locator('[data-dt-kind="outcome"]')).not.toContainText('Class I');
  }
  await early.click();
  await tree.getByRole('checkbox', { name: 'None of the above' }).check();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('Early surgical PVE');
  await tree.getByRole('button', { name: 'Continue' }).click();
  const other = tree.locator('[data-parallel-panel="other-surgical-indication"]');
  await other.getByRole('button', { name: 'No', exact: true }).click();
  await expect(other.locator('[data-dt-node="surveillance"]')).not.toBeVisible();
  await expect(other.locator('[data-parallel-gate-warning]')).toBeVisible();
  await check.getByRole('button', { name: 'PVE status or surgical timing unknown', exact: true }).click();
  await expect(other.locator('[data-dt-node="surveillance"]')).not.toBeVisible();
  await check.getByRole('button', { name: 'Confirmed native valve endocarditis (no PVE)', exact: true }).click();
  await expect(other.locator('[data-dt-node="surveillance"]')).toBeVisible();
  await expect(other.locator('[data-parallel-gate-warning]')).not.toBeVisible();
  await tree.getByRole('button', { name: 'Start again' }).click();
  await expect(results).toHaveCount(0);
  await expect(check).toBeVisible();
  await expect(check.locator('[aria-pressed="true"]')).toHaveCount(0);
  await early.click();
  await tree.dispatchEvent('dt-reset');
  await expect(results).toHaveCount(0);
  await expect(check.locator('[aria-pressed="true"]')).toHaveCount(0);
});
