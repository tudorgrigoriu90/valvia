import { expect, test } from '@playwright/test';

const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const IE = 'valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/';

test('U12 local revision controls clear obsolete conclusions and show the exact answered questions', async ({
  page,
}) => {
  await page.goto(MR + '#algorithm');
  const tree = page.locator('#algorithm [data-decision-tree]');
  const path = tree.locator('[data-dt-path]');
  const last = path.locator(':scope > .dt-card').last();
  const previous = tree.getByRole('button', { name: 'Previous answer' });
  await expect(previous).toBeDisabled();
  await expect(tree.locator('[data-dt-review]')).toBeHidden();
  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  await expect(last).toHaveAttribute('data-dt-state', 'end');
  await expect(last).toContainText('Class I');
  await expect(last).toBeFocused();
  // Local controls appear after the current card, never in an overlay.
  const endpoint = await last.boundingBox();
  const back = await previous.boundingBox();
  if (endpoint === null || back === null) throw new Error('Missing pathway endpoint or local Previous answer control');
  expect(back.y - (endpoint.y + endpoint.height)).toBeLessThan(80);
  await tree.getByText('Review answers', { exact: true }).click();
  const expected = await path
    .locator('[data-dt-state="done"]')
    .evaluateAll((cards) =>
      cards.map((card) => [
        card.querySelector('.dt-text')?.textContent.trim(),
        card.querySelector('[aria-pressed="true"]')?.getAttribute('data-dt-label'),
      ]),
    );
  expect(
    await tree
      .locator('[data-dt-history] button')
      .evaluateAll((buttons) => buttons.map((button) => [...button.children].map((span) => span.textContent.trim()))),
  ).toEqual(expected);
  await tree.locator('[data-dt-history] button').first().focus();
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('data-dt-state', 'active');
  await expect(last).toBeFocused();
  await expect(path.locator('[data-dt-kind="outcome"]')).toHaveCount(0);
  await expect(tree.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(0);

  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  await previous.focus();
  await page.keyboard.press('Enter');
  await expect(last).toHaveAttribute('data-dt-state', 'active');
  await expect(last).toBeFocused();
  await expect(path.locator('[data-dt-kind="outcome"]')).toHaveCount(0);
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(1);

  await tree.getByRole('button', { name: 'Start again', exact: true }).click();
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(0);
  await expect(tree.locator('[aria-pressed="true"]')).toHaveCount(0);
  await expect(last).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => window.innerWidth),
  );
});

test('U12 independent IE panel revision removes only its summary; global and scope resets clear every panel', async ({
  page,
}) => {
  await page.goto(IE + '#timing');
  const tree = page.locator('#timing [data-parallel-tree]');
  const early = tree.locator('[data-parallel-panel="early-pve-check"]');
  const results = tree.locator('[data-parallel-results] > li');
  await early.getByRole('button', { name: 'Confirmed surgical PVE within six months of valve surgery' }).click();
  await tree.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' }).check();
  await tree.getByRole('button', { name: 'Continue' }).click();
  const hf = tree.locator('[data-parallel-panel="shock"]');
  await hf.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results).toHaveCount(2);
  await hf.getByRole('button', { name: 'Reset this pathway' }).click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('Early surgical PVE');
  await expect(hf.locator('[data-dt-state="active"]')).toBeFocused();
  await expect(hf.locator('[data-dt-kind="outcome"]:visible')).toHaveCount(0);
  await hf.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(results).toHaveCount(2);
  await early.getByRole('button', { name: 'Previous answer' }).click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText('Emergency surgery indication');
  await expect(early.locator('[data-dt-history] button')).toHaveCount(0);
  await tree.getByRole('button', { name: 'Start again', exact: true }).click();
  await expect(results).toHaveCount(0);
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(0);
  await expect(tree.locator('[aria-pressed="true"]')).toHaveCount(0);
  await early.getByRole('button', { name: 'Confirmed surgical PVE within six months of valve surgery' }).click();
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(tree).toBeHidden();
  await page.locator('#timing').getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(results).toHaveCount(0);
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(0);
});

test('U12 answers are ephemeral after navigating away and returning', async ({ page }) => {
  await page.goto(MR + '#algorithm');
  const tree = page.locator('#algorithm [data-decision-tree]');
  const storageBefore = await page.evaluate(() => ({
    local: JSON.stringify(localStorage),
    session: JSON.stringify(sessionStorage),
    url: location.href,
  }));
  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  expect(
    await page.evaluate(() => ({
      local: JSON.stringify(localStorage),
      session: JSON.stringify(sessionStorage),
      url: location.href,
    })),
  ).toEqual(storageBefore);
  await page.goto('./');
  await page.goBack();
  await expect(tree.locator('[data-dt-path] [data-dt-kind="outcome"]')).toHaveCount(0);
  await expect(tree.locator('[data-dt-history] button')).toHaveCount(0);
});
