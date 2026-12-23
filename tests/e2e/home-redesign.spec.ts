import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { loadContent } from '../../core/content/loader';
import { visibleMethods, publicPreviewMethod } from '../../core/measurements/atlas';
const methods = visibleMethods(loadContent(process.cwd()).bundle.measurements.values(), false);
const pending = methods.some(publicPreviewMethod);
const KEY = 'valvia.home.sections.v1';
const REF = '[data-home-section=references]';
const ATLAS = '[data-home-section=atlas]';

test('clean profile starts collapsed; independent choices persist, including all four combinations', async ({
  page,
}) => {
  await page.goto('./');
  const refs = page.locator(REF);
  const atlas = page.locator(ATLAS);
  await expect(refs).toBeVisible();
  await expect(refs.locator('summary')).toHaveAccessibleName(/References.*Reference values.*categor/);
  expect(await refs.getAttribute('open')).toBeNull();
  if (!methods.length) {
    await expect(atlas).toHaveCount(0);
    return;
  }
  expect(await atlas.getAttribute('open')).toBeNull();
  await expect(page.locator('[data-search] input')).toBeVisible();
  await expect(page.locator('.hero,[data-saved-links],[data-recent],.upcoming')).toHaveCount(0);
  if (pending) {
    await expect(atlas.locator('#atlas-home-review')).toBeVisible();
    await expect(atlas.locator('summary')).toHaveAccessibleName(/Measurement Atlas.*Not yet clinically reviewed/);
  } else await expect(atlas.locator('#atlas-home-review')).toHaveCount(0);
  await refs.locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(refs).toHaveAttribute('open', '');
  await expect(atlas).not.toHaveAttribute('open', '');
  await page.reload();
  await expect(refs).toHaveAttribute('open', '');
  await atlas.locator('summary').focus();
  await page.keyboard.press('Space');
  await expect(atlas).toHaveAttribute('open', '');
  await page.reload();
  await expect(refs).toHaveAttribute('open', '');
  await expect(atlas).toHaveAttribute('open', '');
  await refs.locator('summary').click();
  await page.reload();
  await expect(refs).not.toHaveAttribute('open', '');
  await expect(atlas).toHaveAttribute('open', '');
  await atlas.locator('summary').click();
  await page.reload();
  await expect(atlas).not.toHaveAttribute('open', '');
  await expect(refs).not.toHaveAttribute('open', '');
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key) ?? '{}') as { references?: boolean; atlas?: boolean },
      KEY,
    ),
  ).toEqual({
    references: false,
    atlas: false,
  });
});

test('direct card, history entry, keyboard focus and eligible counts are preserved', async ({ page }) => {
  await page.goto('./');
  const refs = page.locator(REF);
  await refs.locator('summary').click();
  const far = refs.locator('.category-card:visible').last();
  await far.scrollIntoViewIfNeeded();
  const id = await far.getAttribute('id');
  await far.click();
  await page.goBack();
  await expect(refs).toHaveAttribute('open', '');
  await expect(page.locator('#' + (id ?? 'missing'))).toBeFocused();
  for (const label of ['Children', 'TEE', 'Stress echo', 'Adults']) {
    await page.getByRole('button', { name: label, exact: true }).click();
    const count = await refs.locator('.category-card:visible').count();
    await expect(refs.locator('.home-section__count span:visible')).toHaveText(
      new RegExp('^' + String(count) + ' categor'),
    );
    if (label !== 'Adults') await expect(page.locator(ATLAS)).toBeHidden();
    else if (methods.length) await expect(page.locator(ATLAS)).toBeVisible();
    else await expect(page.locator(ATLAS)).toHaveCount(0);
  }
});

test('explicit fragment and failed-search recovery open References without persisting an automatic toggle', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ references: false, atlas: false }));
  }, KEY);
  await page.goto('./#categories-heading');
  await expect(page.locator(REF)).toHaveAttribute('open', '');
  await expect(page.locator('#categories-heading')).toBeFocused();
  expect(
    await page.evaluate(
      (key) => (JSON.parse(localStorage.getItem(key) ?? '{}') as { references?: boolean }).references,
      KEY,
    ),
  ).toBe(false);
  await page.goto('./');
  const search = page.getByRole('search');
  await search.getByRole('searchbox').fill('TAPSE');
  await expect(search.locator('[data-search-results] li').first()).toBeVisible();
  await search.getByRole('searchbox').press('Escape');
  await expect(search.locator('[data-search-panel]')).toBeHidden();
  await expect(search.getByRole('searchbox')).toBeFocused();
  await expect(page.locator(REF)).not.toHaveAttribute('open', '');
  await search.getByRole('searchbox').fill('EROA');
  await expect(search.locator('[data-search-results] li').first()).toBeVisible();
  await page.locator('#categories-heading').focus();
  await expect(search.locator('[data-search-panel]')).toBeHidden();
  await expect(page.locator('#categories-heading')).toBeFocused();
});

test('all supported widths, both themes, no overflow, summary accessibility, short landscape', async ({ page }) => {
  await page.goto('./');
  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [320, 360, 390, 600, 768, 880, 881, 1024, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await expect(page.locator(REF + ' summary')).toBeVisible();
      if (methods.length) await expect(page.locator(ATLAS + ' summary')).toBeVisible();
      if ([360, 1024].includes(width)) {
        const brand = await page.locator('.wordmark').boundingBox();
        const field = await page.locator('[data-search] input').boundingBox();
        const controls = await page.locator('.population-view-controls').boundingBox();
        if (!brand || !field || !controls) throw new Error('Missing header controls');
        if (width === 360) {
          expect(Math.abs(brand.y - field.y)).toBeLessThan(12);
          expect(controls.y).toBeGreaterThan(field.y + field.height - 2);
        } else {
          expect(brand.x).toBeLessThan(controls.x);
          expect(controls.x).toBeLessThan(field.x);
        }
      }
      if (width === 360) {
        if (methods.length) {
          const box = await page.locator(ATLAS + ' summary').boundingBox();
          expect((box?.y ?? Infinity) + (box?.height ?? Infinity)).toBeLessThan(800);
        }
        expect(
          (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
            .violations,
        ).toEqual([]);
      }
    }
  }
  await page.setViewportSize({ width: 700, height: 350 });
  await expect(page.locator('.site-header')).toHaveCSS('position', 'relative');
});

test('legacy saved bookmark redirects to the noindex management utility and does not erase stored history', async ({
  page,
}) => {
  await page.goto('./');
  await page.evaluate(() => {
    localStorage.setItem('valvia.recent', '[]');
  });
  await page.goto('./#saved-heading');
  await expect(page).toHaveURL(/saved\/#saved-heading$/);
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex');
  await expect(page.locator('#saved-heading')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('valvia.recent'))).toBe('[]');
});

test('storage unavailable or invalid JSON never prevents native disclosure toggling', async ({ page }) => {
  await page.goto('./');
  await page.evaluate((key) => {
    localStorage.setItem(key, 'not-json');
  }, KEY);
  await page.reload();
  await expect(page.locator(REF)).not.toHaveAttribute('open', '');
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('denied');
      },
    });
  });
  await page.reload();
  await page.locator(REF + ' summary').click();
  await expect(page.locator(REF)).toHaveAttribute('open', '');
});

test.describe('no JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('native sections stay usable, search notice and review ribbon remain', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator(REF)).not.toHaveAttribute('open', '');
    await page.locator(REF + ' summary').click();
    await expect(page.locator(REF + ' .category-card').first()).toBeVisible();
    if (methods.length) {
      await page.locator(ATLAS + ' summary').click();
      await expect(page.locator(ATLAS + ' .category-card').first()).toBeVisible();
    }
    if (pending) await expect(page.locator('#atlas-home-review')).toBeVisible();
    await expect(page.locator('.search__noscript')).toBeVisible();
  });
});

test.describe('failed Home search recovery', () => {
  test.use({ serviceWorkers: 'block' });
  test('browse action closes the panel, opens References and leaves preference unchanged', async ({ page }) => {
    await page.route('**/pagefind/pagefind.js', (route) => route.abort());
    await page.goto('./');
    const search = page.getByRole('search');
    await search.getByRole('searchbox').fill('EROA');
    await expect(search.locator('[data-search-status]')).toContainText('Search unavailable');
    await search.getByRole('link', { name: 'Browse by category' }).click();
    await expect(search.locator('[data-search-panel]')).toBeHidden();
    await expect(page.locator(REF)).toHaveAttribute('open', '');
    await expect(page.locator('#categories-heading')).toBeFocused();
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
  });
});
