import { expect, test } from '@playwright/test';
import { approvedAtlas } from '../../site/lib/tte-atlas';

test.skip(!approvedAtlas(), 'Method-level search requires the approved Atlas');

for (const surface of ['home', 'atlas']) {
  test('search selects the typed measurement and restores the result on Back · ' + surface, async ({ page }) => {
    await page.goto(surface === 'home' ? './' : 'measurement-atlas/');
    if (surface === 'home') await page.locator('#acquisition-heading').click();
    const browser = page.locator('[data-atlas-browser=' + surface + ']');
    const input = browser.getByRole('searchbox', { name: 'Search Atlas' });
    const results = browser.locator('[data-atlas-search-results] a:visible');
    await input.fill('PHT');
    await expect(results).toHaveCount(3);
    await expect(results.nth(0)).toHaveAttribute(
      'href',
      /\/rheumatic-ms-cw-adult\/\?method=mitral-pressure-half-time$/,
    );
    await expect(results.nth(1)).toHaveAttribute('href', /\/native-ar-cw-adult\/\?method=ar-pressure-half-time$/);
    await expect(results.nth(2)).toHaveAttribute('href', /\/pr-index-dt\/\?method=pr-pressure-half-time$/);
    await input.fill('jet width');
    const width = results.first();
    await expect(width).toHaveAttribute('href', /\/ar-central-jet\/\?method=ar-jet-width-lvot$/);
    await expect(width).toContainText('Jet width', { ignoreCase: true });
    await width.click();
    await expect(page).toHaveURL(/\/ar-central-jet\/\?method=ar-jet-width-lvot$/);
    await page.goBack();
    await expect(input).toHaveValue('jet width');
    await expect(width).toBeFocused();
    await input.fill('DT');
    await expect(results.first()).toHaveAttribute('href', /\/mitral-e-a-adult\/\?method=mitral-e-deceleration$/);
    await input.fill('IVRT');
    await expect(results.first()).toHaveAttribute('href', /\/lv-ivrt-cw-adult\/\?method=lv-ivrt$/);
    await input.fill('V16');
    await expect(results.first()).toHaveAttribute('href', /\/ar-central-jet\/$/);
    await browser.locator('[data-atlas-clear]').click();
    await expect(browser.getByRole('tab', { name: 'Clinical topic' })).toBeVisible();
  });
}
