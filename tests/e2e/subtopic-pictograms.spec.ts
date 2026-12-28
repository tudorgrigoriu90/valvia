import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';
import { HOME_SECTIONS } from '../../core/site/home-registry';
import { navigationIcon } from '../../site/lib/category-icons';
import { getContent } from '../../site/lib/content';
import { previewTitles } from '../../site/lib/preview';
import { SUBTOPIC_ART } from '../../site/lib/subtopic-icons';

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

// Compare the SVG the browser actually parsed with the drawing for the destination.
// Parsing both sides as SVG avoids differences such as <path /> versus <path></path>.
async function checkPictograms(icons: Locator, ids: string[]) {
  const expected = ids.map((id) => ({ id, art: SUBTOPIC_ART.get(id) ?? navigationIcon(id) }));
  await expect(icons).toHaveCount(expected.length);
  const mismatches = await icons.evaluateAll(
    (nodes, drawings) =>
      drawings.flatMap(({ id, art }, index) => {
        const svg = nodes[index];
        const reference = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        reference.innerHTML = art;
        if (
          svg?.getAttribute('viewBox') !== '0 0 64 64' ||
          svg.getAttribute('stroke') !== '#143954' ||
          svg.getAttribute('stroke-width') !== '3.2' ||
          svg.getAttribute('aria-hidden') !== 'true' ||
          svg.getAttribute('focusable') !== 'false' ||
          svg.innerHTML !== reference.innerHTML
        )
          return [id];
        return [];
      }),
    expected,
  );
  expect(mismatches).toEqual([]);
}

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
  await page.evaluate(() => {
    localStorage.setItem('valvia.category', 'paediatric');
  });
  await page.reload();
  await expect(page.locator('.topic-card--illustrated:visible')).toHaveCount(3);
  await expect(page.locator('.population-view-controls')).toHaveCount(0);
  for (const path of [DIRECTORY + SLUGS[0] + '/', './']) {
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

// Expected directories come from the public navigation model, not the artwork map.
const { navigation } = getContent();
const directories = navigation.visibleNodes().flatMap((parent) => {
  const children = navigation.visibleChildren(parent.id);
  return children.length === 0 ? [] : [{ parent, children }];
});

test('Home shows the matching drawings on active and locked sections and each Reference category', async ({ page }) => {
  await page.goto('./');
  await checkPictograms(
    page.locator('.home-section__pictogram > svg.category-icon, .locked-icon > svg.category-icon'),
    HOME_SECTIONS.map(({ key }) => key),
  );
  await checkPictograms(
    page.locator('[data-home-section=references] .category-card svg.category-icon'),
    navigation.visibleRoots().map(({ id }) => id),
  );
});

for (const { parent, children } of directories) {
  test(`illustrates exactly the direct destinations for ${parent.id}`, async ({ page }) => {
    await page.goto(navigation.urlPath(parent.id));
    const cards = page.locator('article > .topic-list > li > a.topic-card');
    await expect(cards).toHaveCount(children.length);
    await checkPictograms(page.locator('.page-head svg.category-icon'), [parent.id]);
    await checkPictograms(
      cards.locator('svg.topic-card__glyph'),
      children.map(({ id }) => id),
    );
    // Test-only state makes every population's cards available together. The original population switch is
    // tested independently above and by the population suite; no production state or CSS is changed.
    await page.evaluate(() => {
      document.documentElement.dataset.category = 'fixture-all';
    });
    for (const [index, child] of children.entries()) {
      const card = cards.nth(index);
      const group = !navigation.hasContent(child.id) && navigation.children(child.id).length > 0;
      expect(new URL((await card.getAttribute('href')) ?? '', page.url()).pathname).toBe(
        new URL(navigation.urlPath(child.id), new URL(process.env.VALVIA_BASE ?? '/valvia/', page.url())).pathname,
      );
      await expect(card).toHaveAccessibleName(child.title);
      await expect(card).toHaveClass(/topic-card--illustrated/);
      const svg = card.locator('svg.topic-card__glyph');
      await expect(svg).toHaveCount(1);
      await expect(svg).toHaveAttribute('aria-hidden', 'true');
      await expect(svg).toHaveAttribute('focusable', 'false');
      await expect(svg).toHaveCSS('pointer-events', 'none');
      await expect(card.locator('a,button,input,[tabindex]')).toHaveCount(0);
      if (group) {
        const summary = previewTitles(navigation.visibleChildren(child.id).map((topic) => topic.title));
        if (summary !== '') await expect(card).toHaveAccessibleDescription(summary);
        const count = navigation.visibleLeafCount(child.id);
        await expect(card.locator('.topic-list__meta')).toHaveText(
          `${String(count)} ${count === 1 ? 'topic' : 'topics'}`,
        );
      }
      await expect(card.locator('.topic-list__title')).toHaveText(child.title);
    }
    await expect(page.locator('.page-head .category-icon')).toBeVisible();
    await expect(
      page.locator('a[aria-labelledby^="related-"],a[aria-labelledby^="pointer-"]').locator('svg.topic-card__glyph'),
    ).toHaveCount(0);
  });
}

test('related and pointer destinations remain plain even when their topic IDs have artwork', async ({ page }) => {
  for (const kind of ['related', 'pointer'] as const) {
    const candidates = navigation.visibleNodes().flatMap((node) => {
      const targets =
        kind === 'related' && navigation.pointerTargets(node.id).length === 0
          ? navigation.seeAlso(node.id)
          : kind === 'pointer'
            ? navigation.pointerTargets(node.id)
            : [];
      const target = targets.find(({ id }) => SUBTOPIC_ART.has(id));
      return target === undefined ? [] : [{ node, target }];
    });
    const sample = candidates[0];
    if (sample === undefined) throw new Error(`Missing ${kind} cross-link fixture`);
    await page.goto(navigation.urlPath(sample.node.id));
    const card = page.locator(`a[aria-labelledby^="${kind}-${sample.target.id}"]`);
    await expect(card).toHaveCount(1);
    await expect(card).not.toHaveClass(/topic-card--illustrated/);
    await expect(card.locator('svg.topic-card__glyph')).toHaveCount(0);
  }
});

test('long illustrated group previews wrap rather than clip horizontally at 200% text size', async ({ page }) => {
  await page.goto(navigation.urlPath('prosthetic-valves-and-valve-interventions'));
  await page.setViewportSize({ width: 360, height: 900 });
  await page.evaluate(() => {
    document.documentElement.dataset.category = 'fixture-all';
    document.documentElement.style.fontSize = '200%';
  });
  const previews = page.locator('article > .topic-list .topic-card--illustrated .topic-list__preview');
  expect(await previews.count()).toBeGreaterThan(0);
  const overflow = await previews.evaluateAll((elements) =>
    elements.map((element) => element.scrollWidth - element.clientWidth),
  );
  expect(overflow.every((value) => value <= 1)).toBe(true);
});
