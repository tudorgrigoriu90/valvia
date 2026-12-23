import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const DIRECTORY = 'valvular-heart-disease/infective-endocarditis/';
const SLUGS = [
  'endocarditis-diagnostic-criteria',
  'endocarditis-surgical-thresholds',
  'endocarditis-tte-tee-indications',
] as const;
const TITLES = [
  'Endocarditis: echocardiographic diagnostic criteria',
  'Endocarditis: imaging-related surgical thresholds',
  'Endocarditis: TTE / TEE indications',
] as const;

test('pilot preserves the three exact labels, order, destinations and single keyboard stops', async ({ page }) => {
  await page.goto(DIRECTORY);
  const cards = page.locator('.topic-list .topic-card--illustrated');
  await expect(cards).toHaveCount(3);
  for (const [index, title] of TITLES.entries()) {
    const slug = SLUGS[index];
    if (slug === undefined) throw new Error('Missing fixture slug');
    const card = cards.nth(index);
    await expect(card).toHaveAccessibleName(title);
    expect(new URL((await card.getAttribute('href')) ?? '', page.url()).pathname).toBe(
      new URL(DIRECTORY + slug + '/', new URL('../../', page.url())).pathname,
    );
    const icon = card.locator('svg.topic-card__glyph');
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon).toHaveAttribute('focusable', 'false');
    await expect(icon).toHaveCSS('pointer-events', 'none');
    await expect(card.locator('a,button,input,[tabindex]')).toHaveCount(0);
  }
  await expect(page.locator('.page-head .category-icon')).toBeVisible();
  await cards.first().focus();
  await expect(cards.first()).toBeFocused();
  await expect(cards.first()).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Tab');
  await expect(cards.nth(1)).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(cards.nth(2)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`${DIRECTORY}${SLUGS[2]}/$`));
  await expect(page.getByRole('heading', { name: TITLES[2], exact: true })).toBeVisible();
  await page.goBack();
  await expect(cards).toHaveCount(3);
  const glyph = await cards.first().locator('.topic-card__glyph').boundingBox();
  if (glyph === null) throw new Error('Pilot glyph not visible');
  await page.mouse.click(glyph.x + glyph.width / 2, glyph.y + glyph.height / 2);
  await expect(page).toHaveURL(new RegExp(`${DIRECTORY}${SLUGS[0]}/$`));
  await page.goto(DIRECTORY + SLUGS[2] + '/');
  await expect(page.getByRole('heading', { name: TITLES[2], exact: true })).toBeVisible();
});

test('scopes pictograms to direct children without bypassing category gates or decorating other lists', async ({
  page,
}) => {
  await page.goto(DIRECTORY);
  await expect(page.locator('.topic-card__glyph:visible')).toHaveCount(3);
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('.topic-card--illustrated:visible')).toHaveCount(0);
  await expect(page.locator('[data-category-notice]:visible')).toContainText('No Children topics');
  await page.reload();
  await expect(page.locator('.topic-card--illustrated:visible')).toHaveCount(0);
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await expect(page.locator('.topic-card--illustrated:visible')).toHaveCount(3);
  for (const path of ['valvular-heart-disease/', DIRECTORY + SLUGS[0] + '/', 'reference-and-methodology/', './']) {
    await page.goto(path);
    await expect(page.locator('.topic-card__glyph')).toHaveCount(0);
  }
});

test('fits five widths, dark and forced colours, 200% text zoom and print, with accessible links', async ({ page }) => {
  await page.goto(DIRECTORY);
  const cards = page.locator('.topic-card--illustrated');
  const checkGeometry = async () => {
    const results = await cards.evaluateAll((elements) =>
      elements.map((card) => {
        const box = card.getBoundingClientRect();
        const glyph = card.querySelector('.topic-card__glyph')?.getBoundingClientRect();
        const title = card.querySelector('.topic-list__title')?.getBoundingClientRect();
        if (!glyph || !title) throw new Error('Missing card geometry');
        return {
          height: box.height,
          iconWidth: glyph.width,
          safe: glyph.left >= box.left && glyph.right <= title.left && title.right < box.right,
          overflow: card.scrollWidth - card.clientWidth,
          titleOverflow: (card.querySelector('.topic-list__title')?.scrollWidth ?? 0) - title.width,
        };
      }),
    );
    expect(results).toHaveLength(3);
    for (const result of results) {
      expect(result.height).toBeGreaterThanOrEqual(44);
      expect(result.safe).toBe(true);
      expect(result.overflow).toBeLessThanOrEqual(1);
      expect(result.titleOverflow).toBeLessThanOrEqual(1);
      expect(result.iconWidth).toBeGreaterThanOrEqual(24);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()?.width ?? 0,
    );
  };
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await checkGeometry();
  }
  await page.setViewportSize({ width: 360, height: 900 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await checkGeometry();
  await page.emulateMedia({ forcedColors: 'active' });
  await checkGeometry();
  await page.emulateMedia({ forcedColors: 'none', colorScheme: 'light' });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  await checkGeometry();
  await page.evaluate(() => {
    document.documentElement.style.removeProperty('font-size');
  });
  const results = await new AxeBuilder({ page })
    .include('.topic-list')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.topic-card__glyph:visible')).toHaveCount(0);
  await expect(cards.first()).toHaveCSS('padding-left', '16px');
  await expect(cards.first()).toHaveCSS('padding-right', '36px');
  for (const [index, title] of TITLES.entries()) await expect(cards.nth(index)).toHaveAccessibleName(title);
});
