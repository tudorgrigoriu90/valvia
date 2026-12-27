import { MVP_LOCKED } from '../../core/site/mvp';
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HOME_SECTIONS } from '../../core/site/home-registry';
import { isPublishedDraft } from '../../site/lib/release-rehearsal';
const staged = isPublishedDraft();
test('ten independent sections and twelve neutral previews with seven development badges', async ({ page }) => {
  test.skip(MVP_LOCKED, 'This test exercises the unlocked preview cards.');
  await page.goto('./');
  const sections = page.locator('[data-home-section]');
  await expect(sections).toHaveCount(10);
  expect(await sections.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-home-section')))).toEqual(
    HOME_SECTIONS.map((s) => s.key),
  );
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  await expect(page.locator('.home-section__status')).toHaveCount(7);
  for (const section of HOME_SECTIONS)
    await expect(page.locator('[data-home-section="' + section.key + '"] > summary')).toContainText(section.question);
  for (const section of HOME_SECTIONS.filter((s) => s.renderer === 'preview')) {
    const host = page.locator('[data-home-section="' + section.key + '"]');
    await host.locator(':scope > summary').click();
    if (staged && section.key === 'echo-by-view') {
      await expect(host.getByRole('link', { name: /Open Echo by View.*Educational preview/ })).toBeVisible();
      await expect(host.locator('.development-card')).toHaveCount(0);
      continue;
    }
    await expect(host.locator('.development-card')).toHaveCount(2);
    for (const card of await host.locator('.development-card').all()) {
      await card.locator('summary').first().click();
      await expect(card.locator('.development-badge')).toBeVisible();
      await expect(card.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  }
  await expect(page.locator('.development-card')).toHaveCount(staged ? 10 : 12);
  await expect(page.locator('[data-home-section=about] .development-badge')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  // Preview data is nonclinical, does not create independent routes.
  await expect(page.locator('.development-card a[href*="/measurement-atlas/"]')).toHaveCount(staged ? 0 : 2);
});
test('old Home preferences are ignored and untouched', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('valvia.home.sections.v1', JSON.stringify({ references: true, atlas: true }));
  });
  await page.goto('./');
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  await page.locator(MVP_LOCKED ? '#categories-heading' : '#minimum-dataset-heading').click();
  await page.locator('#about-heading').click();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(2);
  await page.reload();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  expect(
    await page.evaluate(() => JSON.parse(localStorage.getItem('valvia.home.sections.v1') ?? '{}') as unknown),
  ).toEqual({
    references: true,
    atlas: true,
  });
});
test('About links retain trust anchors and no support solicitation by default', async ({ page }) => {
  await page.goto('./');
  await page.locator('#about-heading').click();
  await page.getByRole('link', { name: 'Meet the team' }).click();
  await expect(page.getByRole('heading', { name: 'The people behind Valvia' })).toBeVisible();
  await expect(page.locator('main')).toContainText('Free today. Free tomorrow. Free forever.');
  await expect(page.locator('main')).toContainText('Ovidiu');
  await expect(page.locator('main')).toContainText('Tudor');
  for (const id of ['intended-use', 'disclaimer', 'sources', 'how-values-are-shown', 'report'])
    await expect(page.locator('#' + id)).toBeVisible();
  await expect(page.getByRole('link', { name: /Support Valvia/ })).toHaveCount(0);
});
test('the Home section layout is accessible at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('./');
  if (!MVP_LOCKED)
    for (const s of HOME_SECTIONS.filter((s) => s.renderer === 'preview' || s.renderer === 'explorer'))
      await page.locator('[data-home-section="' + s.key + '"] > summary').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations,
  ).toEqual([]);
});
test('all Home sections reflow at 200 percent text size across four widths', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      for (const section of document.querySelectorAll<HTMLDetailsElement>('[data-home-section],.development-card'))
        section.open = true;
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if (MVP_LOCKED) continue;
    const explorer = page.locator('[data-valve-explorer=home]');
    await explorer.locator('[data-explorer-target]').selectOption('MR');
    await explorer.locator('[data-explorer-coexisting]').selectOption('TR');
    await expect(explorer.locator('[data-explorer-question]')).toHaveText(
      'How does Tricuspid regurgitation affect assessment of Mitral regurgitation?',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await explorer.locator('[data-explorer-reset]').click();
    await expect(explorer.locator('[data-explorer-target]')).toBeFocused();
  }
});

test.describe('Public MVP section availability', () => {
  test.skip(!MVP_LOCKED, 'Preview builds retain their independent gallery and interaction workflows.');

  const locked = HOME_SECTIONS.filter((entry) => entry.lifecycle === 'development');
  const selector = 'section[data-locked-section]';
  for (const javaScriptEnabled of [true, false]) {
    test.describe(javaScriptEnabled ? 'with JavaScript' : 'without JavaScript', () => {
      test.use({ javaScriptEnabled });
      test('only References, Measurement Atlas and About Us are operable, including on an old bookmark', async ({
        page,
      }) => {
        await page.goto('./#minimum-dataset-heading');
        const active = page.locator('details[data-home-section]');
        await expect(active).toHaveCount(3);
        expect(await active.evaluateAll((nodes) => nodes.map((node) => node.dataset.homeSection))).toEqual([
          'references',
          'atlas',
          'about',
        ]);
        const cards = page.locator(selector);
        await expect(cards).toHaveCount(7);
        const ordered = page.locator('details[data-home-section], ' + selector);
        expect(
          await ordered.evaluateAll((nodes) =>
            nodes.map((node) => node.dataset.homeSection ?? node.dataset.lockedSection),
          ),
        ).toEqual(HOME_SECTIONS.map((section) => section.key));
        await expect(
          cards.locator(
            'a,button,input,select,textarea,summary,details,iframe,[role=button],[role=link],[tabindex]:not([tabindex="-1"])',
          ),
        ).toHaveCount(0);
        await expect(
          page.locator('.development-card,[data-valve-explorer],.home-section__panel [data-pair-card]'),
        ).toHaveCount(0);
        for (const item of locked) {
          const card = page.locator('[data-locked-section="' + item.key + '"]');
          await expect(card.locator('h2')).toContainText(item.title);
          await expect(card.locator('.construction-tape')).toBeVisible();
          await expect(card.locator('.construction-tape')).toContainText(/under construction/i);
        }
        const original = page.url();
        await page.locator('#minimum-dataset-heading').dispatchEvent('click');
        await expect(page).toHaveURL(original);
        await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
        await page.locator('#acquisition-heading').focus();
        await page.keyboard.press('Tab');
        await expect(page.locator('#about-heading')).toBeFocused();
        await page.keyboard.press('Enter');
        await expect(page.locator('#home-about-team')).toBeVisible();
      });
    });
  }

  test('the locked previews have no public entry points, offline cache or saved destinations', async ({ request }) => {
    for (const path of [
      ...locked.map((item) => item.key + '/'),
      'echo-by-view/tte/09/?frame=09D&mode=teaching&structure=lv',
      'valve-interaction-explorer/?target=AS&coexisting=MR',
      'valve-interaction-explorer/?lesions=AS,TR',
    ]) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(404);
    }
    for (const path of [
      'sw.js',
      'sitemap.xml',
      'llms.txt',
      'saved-destinations.json',
      'manifest.webmanifest',
      './',
      'measurement-atlas/',
      'valvular-heart-disease/multiple-and-mixed-valve-disease/',
    ]) {
      const response = await request.get(path);
      expect(response.ok(), path).toBe(true);
      expect(await response.text(), path).not.toMatch(
        /\/(?:echo-by-view|valve-interaction-explorer|rehearsal-artwork)\//,
      );
    }
  });

  test('a previous gallery return URL opens the available measurement without linking to a locked view', async ({
    page,
  }) => {
    await page.goto('measurement-atlas/mitral-e-a-adult/?fromview=09D');
    await expect(page.locator('[data-atlas-code=M06] iframe')).toBeVisible();
    await expect(page.locator('a[href*="/echo-by-view/"],[data-release-return-view]:visible')).toHaveCount(0);
  });
});
