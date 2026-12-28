import { MVP_LOCKED } from '../../core/site/mvp';
import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { approvedAtlas } from '../../site/lib/tte-atlas';
const KEY = 'valvia.home.sections.v2';
const REF = '[data-home-section=references]';
const ATLAS = '[data-home-section=atlas]';

test('fresh visits ignore legacy choices; independent sections survive traversal but not reload', async ({ page }) => {
  await page.goto('./');
  await page.evaluate((key) => {
    localStorage.setItem(key, JSON.stringify({ references: true, atlas: true, about: true }));
    localStorage.setItem('valvia.home.sections.v1', JSON.stringify({ references: true, atlas: true }));
  }, KEY);
  await page.reload();
  const refs = page.locator(REF),
    atlas = page.locator(ATLAS);
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  await expect(refs.locator(':scope > summary')).toHaveAccessibleName(/^References.*established reference values/);

  await expect(page.locator('[data-search] input')).toBeVisible();
  await expect(page.locator('.hero,[data-saved-links],[data-recent],.upcoming')).toHaveCount(0);
  if (approvedAtlas()) {
    await expect(atlas.locator('#atlas-home-review, .atlas-method-review')).toHaveCount(0);
    await expect(atlas.locator('a[id^=atlas-card-]')).toHaveCount(164);
  } else {
    await expect(atlas.locator('#atlas-home-review')).toBeVisible();
    await expect(atlas.locator(':scope > summary')).toHaveAccessibleName(
      /^Measurement Atlas.*Not yet clinically reviewed/,
    );
  }
  await refs.locator(':scope > summary').focus();
  await page.keyboard.press('Enter');
  await atlas.locator(':scope > summary').focus();
  await page.keyboard.press('Space');
  await expect(refs).toHaveAttribute('open', '');
  await expect(atlas).toHaveAttribute('open', '');
  await page.reload();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  expect(await page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}') as unknown, KEY)).toEqual({
    references: true,
    atlas: true,
    about: true,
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
  const count = await refs.locator('.category-card:visible').count();
  expect(count).toBe(17);
  await expect(refs.locator('.home-section__count,.category-card__meta')).toHaveCount(0);
  await expect(page.locator(ATLAS)).toBeVisible();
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
      (key) => (JSON.parse(localStorage.getItem(key) ?? '{}') as unknown as { references?: boolean }).references,
      KEY,
    ),
  ).toBe(false);
  await page.goto('./');
  const search = page.getByRole('search');
  await search.getByRole('combobox').fill('TAPSE');
  await expect(search.locator('[data-search-results] li').first()).toBeVisible();
  await search.getByRole('combobox').press('Escape');
  await expect(search.locator('[data-search-panel]')).toBeHidden();
  await expect(search.getByRole('combobox')).toBeFocused();
  await expect(page.locator(REF)).not.toHaveAttribute('open', '');
  await search.getByRole('combobox').fill('EROA');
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
      await expect(page.locator(ATLAS + ' > summary')).toBeVisible();
      if ([360, 1024].includes(width)) {
        const brand = await page.locator('.wordmark').boundingBox();
        const field = await page.locator('[data-search] input').boundingBox();
        if (!brand || !field) throw new Error('Missing header field');
        expect(Math.abs(brand.y + brand.height / 2 - field.y - field.height / 2)).toBeLessThan(12);
        expect(brand.x).toBeLessThan(field.x);
        await expect(page.locator('.population-view-controls')).toHaveCount(0);
      }
      if (width === 360) {
        const box = await page.locator(ATLAS + ' > summary').boundingBox();
        expect((box?.y ?? Infinity) + (box?.height ?? Infinity)).toBeLessThan(800);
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
  test('native sections and active release status remain available', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator(REF)).not.toHaveAttribute('open', '');
    await page.locator(REF + ' summary').click();
    await expect(page.locator(REF + ' .category-card').first()).toBeVisible();
    await page.locator(ATLAS + ' > summary').click();
    await page
      .locator(ATLAS + ' [data-atlas-panel=clinical] [data-atlas-group] > summary')
      .first()
      .click();
    await expect(page.locator(ATLAS + ' [data-atlas-panel=clinical] .atlas-method-link:visible').first()).toBeVisible();
    if (approvedAtlas()) {
      await expect(page.locator(ATLAS + ' a[id^=atlas-card-]')).toHaveCount(164);
      await expect(page.locator(ATLAS + ' .atlas-method-review, #atlas-home-review')).toHaveCount(0);
    } else await expect(page.locator('#atlas-home-review')).toBeVisible();
    await expect(page.locator('.search__noscript')).toBeVisible();
  });
});

test.describe('failed Home search recovery', () => {
  test.use({ serviceWorkers: 'block' });
  test('browse action closes the panel, opens References and leaves preference unchanged', async ({ page }) => {
    await page.route('**/pagefind/pagefind.js', (route) => route.abort());
    await page.goto('./');
    const search = page.getByRole('search');
    await search.getByRole('combobox').fill('EROA');
    await expect(search.locator('[data-search-status]')).toContainText('Search unavailable');
    await search.getByRole('link', { name: 'Browse by category' }).click();
    await expect(search.locator('[data-search-panel]')).toBeHidden();
    await expect(page.locator(REF)).toHaveAttribute('open', '');
    await expect(page.locator('#categories-heading')).toBeFocused();
    expect(await page.evaluate((key) => localStorage.getItem(key), KEY)).toBeNull();
  });
});

test('original nummulites flank titles on the left, with distinct pictograms on the right', async ({ page }) => {
  await page.goto('./');
  const headings = page.locator('[data-home-section] > summary > .home-section__heading');
  const count = MVP_LOCKED ? 3 : 10;
  await expect(headings).toHaveCount(count);
  await expect(headings.locator('.home-section__marker > .home-marker[aria-hidden=true]')).toHaveCount(count);
  const icons = headings.locator('.home-section__pictogram > .category-icon[aria-hidden=true]');
  await expect(icons).toHaveCount(count);
  expect(new Set(await icons.evaluateAll((nodes) => nodes.map((node) => node.innerHTML))).size).toBe(count);

  for (const scheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      for (const zoom of ['100%', '200%']) {
        await page.evaluate((size) => (document.documentElement.style.fontSize = size), zoom);
        const positioned = await headings.evaluateAll((nodes) =>
          nodes.every((node) => {
            const box = (selector: string) => node.querySelector(selector)?.getBoundingClientRect();
            const marker = box('.home-section__marker > .home-marker');
            const title = box('.home-section__title');
            const icon = box('.home-section__pictogram > .category-icon');
            const chevron = box('.home-section__chevron');
            return (
              marker &&
              title &&
              icon &&
              chevron &&
              marker.width === 22 &&
              icon.width >= 30 &&
              icon.height >= 30 &&
              marker.right <= title.left &&
              title.right <= icon.left &&
              icon.right <= chevron.left &&
              chevron.right <= node.getBoundingClientRect().right
            );
          }),
        );
        expect(positioned, `${scheme} ${String(width)}px, ${zoom} text`).toBe(true);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    }
  }
});

test('approved Atlas starts with search and keeps the signal and expansion methods in the same list', async ({
  page,
}) => {
  test.skip(!approvedAtlas(), 'Approved collection only');
  await page.goto('./');
  await page.locator('#acquisition-heading').click();
  const atlas = page.locator(ATLAS);
  await expect(atlas.locator('a[href$="/measurement-atlas/"], a[href$="/measurement-atlas/analysis/"]')).toHaveCount(0);
  const search = atlas.getByRole('searchbox', { name: 'Search Atlas' });
  await search.fill('Pulmonary venous flow');
  await expect(
    atlas.locator('[data-atlas-search-results] a[href*="/analysis/pulmonary-venous-flow-adult/"]').first(),
  ).toBeVisible();
  await search.fill('V21');
  const hit = atlas.locator('[data-atlas-search-results] [data-atlas-row=prosthetic-tr-colour] a');
  await expect(hit).toBeVisible();
  await expect(hit).toHaveAttribute('href', /measurement-atlas\/prosthetic-tr-colour\/$/);
  await expect(page.locator('a[href$="/echo-by-view/"]')).toHaveCount(MVP_LOCKED ? 0 : 1);
});
