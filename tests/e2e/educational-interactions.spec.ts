import { downloadOffline } from './offline-helper';
import { MVP_LOCKED } from '../../core/site/mvp';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { existsSync } from 'node:fs';
import { allCataloguePairs } from '../../core/interactions/catalogue';
const path = 'valve-interaction-explorer/';
test.skip(
  MVP_LOCKED,
  'Interaction previews are checked in unlocked builds. Public route exclusions are checked in next-release-home.',
);
const live = existsSync('release/interaction-draft/publication.json');
test.skip(!live, 'No explicitly released educational interaction projection');
for (const pair of allCataloguePairs())
  test('F25: ' + pair.join('+') + ' retains both directional views in either order', async ({ page }) => {
    await page.goto(path + '?lesions=' + pair.join(','));
    const active = page.locator('[data-pair-card="' + pair.join('+') + '"]');
    await expect(active).toBeVisible();
    await expect(active.locator('[data-branch]')).toHaveCount(4);
    await expect(active.locator('[data-direction]')).toHaveCount(2);
    await expect(active.locator('[data-direction]').nth(0)).toBeVisible();
    await expect(active.locator('[data-direction]').nth(1)).toBeVisible();
    await page.goto(path + '?lesions=' + [...pair].reverse().join(','));
    await expect(active).toBeVisible();
    await expect(active.locator('[data-path=both]')).toHaveAttribute('aria-pressed', 'true');
    await expect(active.locator('[data-demo-label]')).toBeHidden();
    await expect(page.locator('.review-banner')).toContainText('Not yet clinically reviewed');
  });
test('F01/06/09/18/29: duplicates, malformed URLs, complete selection warnings and pair resets', async ({ page }) => {
  await page.goto(path + '?lesions=MR,AS,MR');
  await expect(page.locator('[data-pair-card="AS+MR"]')).toBeVisible();
  for (const query of [
    'target=AS&coexisting=AS',
    'lesions=bad',
    'lesions=AS,MR&pair=AS,TR',
    'lesions=AS,MR&target=AS',
    'target=AS&target=MR',
  ]) {
    await page.goto(path + '?' + query);
    await expect(page.locator('[data-pair-status]')).toContainText('valid lesions');
    await expect(page.locator('[data-pair-card]:visible')).toHaveCount(0);
  }
  await page.goto(path + '?lesions=AS');
  await expect(page.locator('[data-pair-status]')).toHaveText('Choose another lesion.');
  await page.goto(path + '?lesions=AS,AR,MR&pair=AS,MR');
  await expect(page.locator('[data-pair-options] button')).toHaveCount(3);
  await expect(page.locator('[data-warning-list] > li')).toHaveCount(3);
  const active = page.locator('[data-pair-card="AS+MR"]');
  await active.locator('[data-path=A]').click();
  await active.locator('[data-target=AS]').click();
  await page.locator('[data-pair-options]').getByRole('button', { name: 'AS + AR', exact: true }).click();
  await expect(page.locator('[data-pair-card="AS+AR"] [data-path=both]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-pair-card="AS+AR"] [data-target][aria-pressed=true]')).toHaveCount(0);
  await page.goto(path + '?lesions=TS,PR,TR');
  await expect(page.locator('[data-warning-list] > li')).toHaveCount(3);
  await page.goto(path + '?lesions=AS,AR,MS,MR,TS,TR,PS,PR');
  await expect(page.locator('[data-pair-options] button')).toHaveCount(28);
  await expect(page.locator('[data-warning-list] > li')).toHaveCount(28);
  await page.locator('[data-pair-reset]').click();
  await expect(page).not.toHaveURL(/lesions=/);
  await expect(page.locator('[data-pair-id=VI05]')).toBeVisible();
  await expect(page.locator('[data-lesion=AS]')).toBeFocused();
});
test('F15/17/26/27/28/30: initial demo, keyboard path focus, mobile print, offline, safe educational scope', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await downloadOffline(page);
  await page.goto(path);
  const active = page.locator('[data-pair-id=VI05]');
  await expect(active.locator('[data-demo-label]')).toBeVisible();
  await expect(page.getByText('Acute aortic syndromes', { exact: true })).toBeVisible();
  await expect(active).toContainText('24.75 mmHg');
  await active.locator('[data-path=A]').focus();
  await page.keyboard.press('Enter');
  await expect(active.locator('[data-path=A]')).toHaveAttribute('aria-pressed', 'true');
  await expect(active.locator('[data-branch=B]').first()).toBeVisible();
  await expect(active.locator('[data-path-status]')).toContainText('comparison retained');
  await active.locator('[data-target=AS]').click();
  await expect(active.locator('[data-direction=AS]')).toHaveAttribute('data-highlight', 'true');
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.emulateMedia({ media: 'print' });
  await expect(active.locator('[data-branch=B]').first()).toBeVisible();
  await expect(active.locator('[data-direction=TR]')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations,
  ).toEqual([]);
  await page.goto(path + '?lesions=AR,PR');
  await expect(page.locator('[data-pair-id=VI24]')).toContainText('30 mL');
  await expect(page.locator('[data-pair-id=VI24]')).toContainText(/zero|0 mL/i);
  await expect(page.locator('[data-educational-explorer] input:not([type=checkbox])')).toHaveCount(0);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('[data-pair-id=VI24]')).toBeVisible();
  await context.setOffline(false);
});
