import { MVP_LOCKED } from '../../core/site/mvp';
import { expect, test } from '@playwright/test';
import { LESIONS, orderedPairs } from '../../core/interactions/model';
const route = 'valve-interaction-explorer/';
import { existsSync } from 'node:fs';
test.skip(
  MVP_LOCKED,
  'Interaction previews are checked in unlocked builds. Public route exclusions are checked in next-release-home.',
);
const educational = existsSync('release/interaction-draft/publication.json');

for (const [initial] of LESIONS)
  test(
    'all seven ordered combinations for ' + initial + ' show the neutral empty state and reverse twice',
    async ({ page }) => {
      test.skip(educational, 'Educational pair coverage is tested separately');
      test.setTimeout(60_000);
      await page.goto(route);
      const root = page.locator('[data-valve-explorer=page]');
      const target = root.locator('[data-explorer-target]'),
        coexisting = root.locator('[data-explorer-coexisting]');
      await expect(coexisting).toBeDisabled();
      for (const { target: t, coexisting: c } of orderedPairs().filter((pair) => pair.target === initial)) {
        await target.selectOption(t);
        await expect(coexisting.locator('option[value=' + t + ']')).toHaveAttribute('disabled', '');
        await coexisting.selectOption(c);
        await expect(root.locator('[data-explorer-status]')).toHaveText(
          'This interaction has not yet been populated. Clinical review is pending.',
        );
        await expect(root.locator('[data-explorer-result]')).toBeEmpty();
        await expect(page).toHaveURL(new RegExp('target=' + t + '&coexisting=' + c + '$'));
        await root.locator('[data-explorer-reverse]').click();
        await expect(target).toHaveValue(c);
        await expect(coexisting).toHaveValue(t);
        await root.locator('[data-explorer-reverse]').click();
        await expect(target).toHaveValue(t);
        await expect(coexisting).toHaveValue(c);
      }
      await root.locator('[data-explorer-reset]').click();
      await expect(target).toBeFocused();
      await expect(coexisting).toBeDisabled();
      await expect(page).toHaveURL(/valve-interaction-explorer\/$/);
    },
  );
test('eight invalid self pairs and malformed URLs show a correction, not stale data', async ({ page }) => {
  test.skip(educational, 'Educational URL validation is tested separately');
  for (const [id] of LESIONS) {
    await page.goto(route + '?target=' + id + '&coexisting=' + id);
    await expect(page.locator('[data-explorer-status]')).toContainText('two different valid');
    await expect(page.locator('[data-explorer-result]')).toBeEmpty();
  }
  for (const qs of [
    'target=unknown',
    'target=AS&target=AR',
    'coexisting=MR',
    'target=AS&coexisting=MR&coexisting=TR',
  ]) {
    await page.goto(route + '?' + qs);
    await expect(page.locator('[data-explorer-status]')).toContainText('two different valid');
  }
  await page.goto(route + '?target=AS');
  await expect(page.locator('[data-explorer-status]')).toHaveText('Choose the coexisting lesion.');
});
test('Home opens direct pair without navigation, Back restores directional choice, noindex and reciprocal shortcut', async ({
  page,
}) => {
  await page.goto('./');
  await page.locator('#valve-interaction-explorer-heading').click();
  const root = page.locator('[data-valve-explorer=home]');
  await root.locator('[data-explorer-target]').selectOption('AS');
  await root.locator('[data-explorer-coexisting]').selectOption('MR');
  const href = await root.locator('[data-explorer-direct]').getAttribute('href');
  expect(href).toMatch(/valve-interaction-explorer\/\?target=AS&coexisting=MR$/);
  await root.locator('[data-explorer-direct]').click();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  if (educational) {
    await expect(page.locator('[data-pair-card="AS+MR"]')).toBeVisible();
    await expect(page.locator('[data-pair-card="AS+MR"] [data-target=AS]')).toHaveAttribute('aria-pressed', 'true');
  } else {
    await expect(page.locator('[data-explorer-target]')).toHaveValue('AS');
    await page.locator('[data-explorer-reverse]').click();
  }
  await page.goBack();
  await expect(page.locator('[data-explorer-target]')).toHaveValue('AS');
  await page.locator('a').filter({ hasText: 'Related reference: Multiple and mixed valve disease' }).click();
  await expect(page.getByRole('link', { name: 'Open Valve Interaction Explorer' })).toBeVisible();
});
