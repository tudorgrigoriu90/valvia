import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const active = process.env.VALVIA_INSIGHTS_MODE === 'active';
const fixture =
  active &&
  process.env.VALVIA_INSIGHTS_ORIGIN === 'https://insights.invalid' &&
  process.env.VALVIA_SITE === 'https://fixture.invalid';

test('every footer links to a single privacy notice with stable anchors', async ({ page }) => {
  await page.goto('./');
  if (active) {
    await expect(page.locator('link[rel=modulepreload][href*="/insights."]')).toHaveCount(1);
    // Real-site configuration intentionally refuses localhost/WebDriver execution.
    if (fixture) await expect(page.locator('[data-ins-invite]')).toBeVisible();
    else await expect(page.locator('[data-ins-invite]')).toBeHidden();
  }
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy & settings' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy & settings' })).toBeVisible();
  await expect(page.locator('#summary + p')).toContainText('never sell');
  await expect(page.locator('article')).not.toContainText('collects no personal data');
  await expect(page.locator('#hosting + p')).toContainText('IP addresses');
  await expect(page.locator('#problem-reports')).toHaveText('Reporting a problem');
  await expect(page.locator('#reports')).toHaveText('Reporting a problem');
  expect(
    await page.locator('[id]').evaluateAll((nodes) => new Set(nodes.map((el) => el.id)).size === nodes.length),
  ).toBe(true);
});

test('disabled release never loads beacons or accesses a choice', async ({ page, context, baseURL }) => {
  test.skip(process.env.VALVIA_INSIGHTS_MODE === 'active', 'Separate explicitly enabled local fixture');
  const external: string[] = [];
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && new URL(req.url()).origin !== new URL(baseURL ?? 'http://localhost').origin)
      external.push(req.url());
  });
  await page.addInitScript(() => {
    for (const method of ['getItem', 'removeItem', 'setItem'] as const) {
      const original = Object.getOwnPropertyDescriptor(Storage.prototype, method)?.value as (
        key: string,
        value?: string,
      ) => unknown;
      Object.defineProperty(Storage.prototype, method, {
        value: function (this: Storage, key: string, value: string) {
          if (key.startsWith('valvia.insights.')) document.documentElement.dataset.storageTouched = 'yes';
          return Reflect.apply(original, this, [key, value]);
        },
      });
    }
  });
  await page.goto('./');
  await expect(page.locator('link[rel=modulepreload][href*="/insights."]')).toHaveCount(0);
  await page.locator('#search-input').fill('LAVI');
  await page.locator('#search-input').press('Enter');
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await expect(
    page.locator('[data-storage-touched],[data-insights],[data-ins-invite],[data-ins-reminder]'),
  ).toHaveCount(0);
  await page.goto('privacy/');
  await expect(page.locator('#analytics + p')).toContainText('statistics are off');
  await expect(page.locator('[data-ins-yes], [data-storage-touched]')).toHaveCount(0);
  expect(external).toEqual([]);
  expect(await context.cookies()).toEqual([]);
});
// The real collector is never exercised by the synthetic or disabled builds.
if (active && !fixture) {
  test('compiled production analytics stays inactive in a local automated browser', async ({ page, context }) => {
    const requests: string[] = [];
    // Even a regression must not transmit real analytics during CI.
    await context.route('https://counts.valvia-echo.se/**', async (route) => {
      requests.push(route.request().url());
      await route.abort();
    });
    await page.clock.install();
    const runtime = page.waitForResponse((response) => /\/_astro\/insights\.[\w-]+\.js$/.test(response.url()));
    await page.goto('./');
    expect((await runtime).ok()).toBe(true);
    const invite = page.locator('[data-ins-invite]');
    await expect(page.locator('html')).toHaveAttribute('data-insights-site', 'https://valvia-echo.se');
    await expect(invite).toHaveCount(1);
    const search = page.locator('#search-input');
    await search.fill('ValviaSyntheticLocalGuardCheck');
    await expect(page.locator('[data-search-status]')).toHaveText('No results');
    await page.clock.runFor(2100);
    await search.press('Enter');
    await page.clock.runFor(2100);
    await expect(invite).toBeHidden();
    await expect(page.locator('[data-ins-invite][data-mounted]')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
    expect(requests).toEqual([]);
  });
}

test('privacy controls have accessible names and reflow at small sizes', async ({ page }) => {
  await page.goto('privacy/');
  await expect(page.getByRole('button', { name: 'Download for offline use' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Remove offline copy' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

// Only the reserved synthetic origin permits an automated browser to mount the invitation.
if (fixture) {
  test('visible first-visit invitation does not obscure keyboard footer focus or short-screen navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('./');
    const invite = page.locator('[data-ins-invite]');
    await expect(invite).toBeVisible();
    const link = page.getByRole('contentinfo').getByRole('link', { name: 'Privacy & settings' });
    // Inline links can wrap differently with platform fonts. The center of a
    // multi-line bounding box can be blank space. Check each actual line box,
    // and report the geometry on failure so a genuine obstruction isn't masked.
    const focusGeometry = () =>
      page.evaluate(() => {
        const el = document.activeElement;
        if (!(el instanceof HTMLElement)) return { visible: false, rectangles: [] };
        const rectangles = Array.from(el.getClientRects())
          .filter((r) => r.width > 0 && r.height > 0)
          .map((r) => {
            const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return {
              top: r.top,
              bottom: r.bottom,
              hit: hit?.tagName,
              visible: r.top >= 0 && r.bottom <= innerHeight && !!hit && el.contains(hit),
            };
          });
        return { visible: rectangles.length > 0 && rectangles.every((r) => r.visible), rectangles };
      });
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: 800 });
      // Reproduce a browser that regards an obscured footer as already in view.
      await link.evaluate((element) => {
        if (element instanceof HTMLElement) element.blur();
        window.scrollBy({ top: element.getBoundingClientRect().bottom - innerHeight + 8, behavior: 'instant' });
        if (element instanceof HTMLElement) element.focus({ preventScroll: true });
      });
      await expect(link).toBeFocused();
      await expect.poll(focusGeometry).toMatchObject({ visible: true });
      await page.keyboard.press('Shift+Tab');
      await expect.poll(focusGeometry).toMatchObject({ visible: true });
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
      await expect.poll(focusGeometry).toMatchObject({ visible: true });
    }
    await expect(invite).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
    await page.setViewportSize({ width: 667, height: 375 });
    await expect(invite).toHaveCSS('position', 'static');
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy & settings' })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
  });
}
