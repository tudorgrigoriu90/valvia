import { downloadOffline } from './offline-helper';
import { MVP_LOCKED } from '../../core/site/mvp';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { hasErrors, loadContent } from '../../core/content/loader';
import { figureName, visibleMethods, publishedFigure, publicPreviewMethod } from '../../core/measurements/atlas';
import { buildNavigation } from '../../core/navigation/tree';
import { isPublishedDraft, releaseRehearsal } from '../../site/lib/release-rehearsal';
import { approvedAtlas } from '../../site/lib/tte-atlas';
import { analysisEducation } from '../../site/lib/analysis-education';

const { bundle, problems } = loadContent(process.cwd());
if (hasErrors(problems)) throw new Error('Invalid content used by Atlas tests');
const navigation = buildNavigation(bundle.topics);
const visible = visibleMethods(bundle.measurements.values(), false);
const pending = visible.some(publicPreviewMethod);
const directory = 'measurement-atlas/';

const approved = approvedAtlas();
const publishedViews = isPublishedDraft() ? releaseRehearsal() : undefined;
const staged = approved ? undefined : publishedViews;
const analysis = approved ? undefined : analysisEducation();
test.describe('Legacy standalone method layout', () => {
  test.skip(approved || !!staged, 'This build uses a release catalogue instead of the legacy pilot');
  test('standalone Atlas emits only approved or exact authorized yellow-ribbon preview methods and never modifies reference pages', async ({
    request,
  }) => {
    const sw = await (await request.get('sw.js')).text();
    const sitemap = await (await request.get('sitemap.xml')).text();
    const home = await (await request.get('./')).text();
    const dir = await request.get(directory);
    expect(dir.status()).toBe(visible.length ? 200 : 404);
    expect(home.includes('data-atlas-home')).toBe(visible.length > 0);
    expect(home.includes('id="atlas-home-review"')).toBe(pending);
    expect(sitemap.includes('<loc>') && sitemap.includes('/measurement-atlas/</loc>')).toBe(
      visible.length > 0 && !pending,
    );
    expect(sw.includes('/measurement-atlas/')).toBe(visible.length > 0);
    const list = await dir.text();
    for (const entry of bundle.measurements.values()) {
      const { method } = entry;
      const reference = navigation.urlPath(method.referenceAssociation.topic).replace(/^\//, '');
      const html = await (await request.get(reference)).text();
      expect(html).not.toContain('data-measurement-atlas');
      // Contextual links are allowed only for exact published candidates; no embedded clinical method body.
      if (!visible.some((entry) => entry.method.id === method.id)) expect(html).not.toContain(directory + method.id);
      const path = directory + method.id + '/';
      const asset = `measurement-figures/${figureName(entry)}.svg`;
      const isApproved = method.review.status === 'approved';
      const preview = publicPreviewMethod(entry);
      const published = isApproved || preview;
      expect(list.includes('id="atlas-card-' + method.id + '"')).toBe(published);
      expect(sw.includes(path)).toBe(published);
      expect(sitemap.includes(path)).toBe(isApproved);
      expect(sw.includes(asset)).toBe(published);
      const page = await request.get(path);
      expect(page.status()).toBe(published ? 200 : 404);
      const figure = await request.get(asset);
      expect(figure.status()).toBe(published ? 200 : 404);
      if (published) {
        expect(await page.text()).not.toContain('PRIVATE SME REVIEW DRAFT');
        expect(await figure.text()).toBe(publishedFigure(entry));
        if (preview) {
          expect(await page.text()).toContain('Not yet clinically reviewed');
          expect(await page.text()).toContain('name="robots" content="noindex"');
          expect(await figure.text()).toContain('Not for clinical use');
        }
      }
    }
  });

  for (const { method } of visible) {
    test(`${method.id}: Home to standalone method, source independence, exact return and context gates`, async ({
      page,
    }) => {
      const path = directory + method.id + '/';
      await page.goto('./');
      const home = page.locator('[data-atlas-home]');
      await expect(home).toBeVisible();
      await expect(home.locator('a[id^=atlas-card-]')).toHaveCount(visible.length);
      await expect(home.getByText('How should I perform the measurement?')).toBeVisible();
      await home.locator(':scope > summary').click();
      const card = home.locator('#atlas-card-' + method.id);
      await card.locator('xpath=ancestor::details[@data-atlas-group]/summary').click();
      await card.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp('/' + path + '$'));
      const body = page.locator('[data-measurement-atlas]');
      await expect(body.locator('ol')).toBeVisible();
      if (method.review.status === 'draft')
        await expect(page.locator('.review-banner')).toContainText('Not yet clinically reviewed');
      await expect(body.locator('img')).toHaveAttribute('alt', method.figure.alt);
      await body.locator('img').scrollIntoViewIfNeeded();
      await body.locator('img').evaluate((img: HTMLImageElement) => img.decode());
      expect(
        (
          await new AxeBuilder({ page })
            .include('[data-atlas-page]')
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
            .analyze()
        ).violations,
      ).toEqual([]);
      for (const society of ['ase', 'esc', 'all']) {
        await page.evaluate((value) => {
          localStorage.setItem('valvia.society', value);
        }, society);
        await page.reload();
        await expect(body).toBeVisible();
        expect(await page.evaluate(() => localStorage.getItem('valvia.society'))).toBe(society);
      }
      for (const category of ['adult', 'paediatric', 'TEE', 'stress']) {
        await page.evaluate((value) => {
          localStorage.setItem('valvia.category', value);
        }, category);
        await page.reload();
        await expect(body).toBeVisible();
        await expect(body).toContainText('Adult TTE');
      }
      await page.emulateMedia({ media: 'print' });
      await expect(body).toBeVisible();
      if (method.review.status === 'draft') await expect(page.locator('.review-banner')).toBeVisible();
      await page.emulateMedia({ media: 'screen' });
      await page.getByRole('link', { name: 'Back to Measurement Atlas' }).click();
      await expect(page.locator('#atlas-card-' + method.id)).toBeFocused();
      await page.goBack();
      await expect(body).toBeVisible();
      await page.goForward();
      await expect(page.locator('#atlas-card-' + method.id)).toBeVisible();
    });
    test(`${method.id}: standalone share controls and labelled figure offline`, async ({ page, context }) => {
      await downloadOffline(page);
      const path = directory + method.id + '/';
      await page.addInitScript(() =>
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: () => Promise.reject(new Error('Clipboard denied')) },
        }),
      );
      await page.goto(path + '?private-query=test#main');
      const body = page.locator('[data-measurement-atlas]');
      if (method.review.status === 'approved') {
        await body.getByRole('button', { name: /Copy method link/ }).click();
        const expected = new URL(page.url());
        expected.search = '';
        expected.hash = '';
        await expect(body.locator('[data-method-copy-status] a')).toHaveAttribute('href', expected.href);
      } else {
        await expect(body.getByRole('button', { name: /Copy method link/ })).toHaveCount(0);
        await expect(page.locator('.review-banner')).toBeVisible();
      }
      const image = body.locator('img');
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img: HTMLImageElement) => img.decode());
      await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 45_000 });
      await context.setOffline(true);
      try {
        await page.goto(path);
        await expect(body.locator('ol')).toBeVisible();
        if (method.review.status === 'draft')
          await expect(page.locator('.review-banner')).toContainText('Not yet clinically reviewed');
        await image.scrollIntoViewIfNeeded();
        await image.evaluate((img: HTMLImageElement) => img.decode());
      } finally {
        await context.setOffline(false);
      }
    });
  }
});

test('private review routes, assets, search and caches are absent from production', async ({ request }) => {
  for (const path of [
    ...(!publishedViews ? ['echo-by-view/tte/29/'] : []),
    'imaging-review/',
    'imaging-review/pulmonary-venous-flow-adult/',
    'visual-standard-review/',
    'imaging-artwork/',
  ]) {
    expect((await request.get(path)).status()).toBe(404);
  }
  for (const path of ['./', 'valve-interaction-explorer/', 'measurement-atlas/', 'sw.js', 'sitemap.xml']) {
    const body = await (await request.get(path)).text();
    expect(body).not.toContain('Draft acquisition guidance');
    expect(body).not.toContain('data-review-item');
    expect(body).not.toContain('imaging-artwork/');
    expect(body).not.toContain('source-checked-draft');
    expect(body).not.toContain('PrivateValveExplorer.astro');
    expect(body).not.toContain('ReviewedAnatomy.astro');
    expect(body).not.toContain('_...record_.astro');
    expect(body).not.toContain('_...view_.astro');
  }
});

// All 46 legacy bookmarks and their offline cache entries must respect the same release policy.
test('teaching view availability follows the public release policy', async ({ request }) => {
  if (!publishedViews) return;
  const sw = await (await request.get('sw.js')).text();
  const sitemap = await (await request.get('sitemap.xml')).text();
  expect(publishedViews.views).toHaveLength(46);
  for (const view of publishedViews.views) {
    const path = 'echo-by-view/tte/' + view.id + '/';
    expect(sw.includes(path), path).toBe(!MVP_LOCKED);
    expect(sitemap).not.toContain(path);
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(MVP_LOCKED ? 404 : 200);
    await response.dispose();
  }
  if (MVP_LOCKED) {
    const asset = publishedViews.views[0]?.frames[0]?.asset;
    if (!asset) throw new Error('Missing gallery asset for route check');
    expect((await request.get('rehearsal-artwork/' + asset)).status()).toBe(404);
  }
});

test.describe('Authorized staged educational Atlas', () => {
  test.skip(!staged, 'These assertions apply only when serving the draft Atlas projection');
  test('exact projection, old reference scope, source independence, search and cache exclusions', async ({
    request,
  }) => {
    if (!staged) throw Error('missing staged projection');
    const sw = await (await request.get('sw.js')).text();
    const sitemap = await (await request.get('sitemap.xml')).text();
    const home = await (await request.get('./')).text();
    const directoryHtml = await (await request.get(directory)).text();
    expect(staged.methods.length).toBe(19);
    expect(home).toContain('id="atlas-home-review"');
    for (const method of staged.methods) {
      const path = directory + method.id + '/';
      expect(home).toContain('id="atlas-card-' + method.id + '"');
      expect(directoryHtml).toContain('id="atlas-card-' + method.id + '"');
      expect(sw).toContain(path);
      expect(sitemap).not.toContain(path);
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const body = await response.text();
      expect(body).toContain('Not yet clinically reviewed');
      expect(body).toContain('name="robots" content="noindex"');
      expect(body).not.toContain('PRIVATE SME REVIEW DRAFT');
    }
    for (const entry of bundle.measurements.values()) {
      const reference = navigation.urlPath(entry.method.referenceAssociation.topic).replace(/^\//, '');
      const body = await (await request.get(reference)).text();
      expect(body).not.toContain('data-measurement-atlas');
      if (!staged.methods.some((m) => m.id === entry.method.id))
        expect(body).not.toContain(directory + entry.method.id);
    }
    for (const path of ['measurement-atlas/lv-gls-ste-adult/', 'imaging-review/', 'visual-standard-review/'])
      expect((await request.get(path)).status()).toBe(404);
  });
  test('expanded staged Home meets accessibility checks at narrow width', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('./');
    await page.locator('[data-atlas-home] > summary').click();
    await expect(page.locator('[data-atlas-home] a[id^=atlas-card-]')).toHaveCount(19);
    expect(
      (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
        .violations,
    ).toEqual([]);
  });
});

test('the published teaching gallery remains accessible at narrow width', async ({ page }) => {
  test.skip(MVP_LOCKED || !publishedViews, 'The public MVP excludes the educational gallery.');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('echo-by-view/');
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
      .violations,
  ).toEqual([]);
  await page.goto('echo-by-view/tte/09/?frame=09D&mode=teaching&structure=lv');
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
      .violations,
  ).toEqual([]);
});
test.describe('Published draft method cards', () => {
  for (const method of staged?.methods ?? []) {
    test(
      method.id + ': direct Home card, draft marks, local preferences, print and accessibility',
      async ({ page }) => {
        await page.goto('./');
        const home = page.locator('[data-atlas-home]');
        // The educational analysis-only collection has a separate link, not a full method card.
        await expect(home.locator('a[id^=atlas-card-]')).toHaveCount(staged?.methods.length ?? 0);
        await expect(home.locator('a[data-analysis-hub]')).toHaveCount(analysis ? 1 : 0);
        expect(
          await home
            .locator('[data-atlas-panel=clinical] [data-atlas-row]')
            .evaluateAll((nodes) => new Set(nodes.map((n) => n.getAttribute('data-atlas-row'))).size),
        ).toBe(staged?.methods.length ?? 0);
        expect(
          await home
            .locator('[data-atlas-panel=technique] [data-atlas-row]')
            .evaluateAll((nodes) => new Set(nodes.map((n) => n.getAttribute('data-atlas-row'))).size),
        ).toBe(staged?.methods.length ?? 0);
        await home.locator(':scope > summary').click();
        if (analysis) {
          await expect(home.getByRole('link', { name: /Signal analysis previews/ })).toHaveAttribute(
            'href',
            /measurement-atlas\/analysis\/$/,
          );
        }
        const card = home.locator('#atlas-card-' + method.id);
        await card.locator('xpath=ancestor::details[@data-atlas-group]/summary').click();
        await card.focus();
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(new RegExp('/' + directory + method.id + '/$'));
        const body = page.locator('[data-release-method]');
        await expect(body).toHaveAttribute('data-release-method', method.id);
        await expect(page.locator('.review-banner')).toBeVisible();
        await expect(body.locator('[data-release-figure]')).toHaveCount(method.figures.length);
        await expect(body.locator('[data-release-signal]')).toHaveCount(method.signals.length);
        await expect(body.getByRole('button', { name: /Copy method link/ })).toHaveCount(0);
        for (const img of await body.locator('[data-release-figure] img').all()) {
          await img.scrollIntoViewIfNeeded();
          await img.evaluate((el: HTMLImageElement) => el.decode());
        }
        expect(
          (
            await new AxeBuilder({ page })
              .include('[data-atlas-page]')
              .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
              .analyze()
          ).violations,
        ).toEqual([]);
        for (const society of ['ase', 'esc', 'all']) {
          await page.evaluate((value) => {
            localStorage.setItem('valvia.society', value);
          }, society);
          await page.reload();
          await expect(body).toBeVisible();
          expect(await page.evaluate(() => localStorage.getItem('valvia.society'))).toBe(society);
        }
        for (const category of ['adult', 'paediatric', 'TEE', 'stress']) {
          await page.evaluate((value) => {
            localStorage.setItem('valvia.category', value);
          }, category);
          await page.reload();
          await expect(body).toBeVisible();
          await expect(body).toContainText(method.population === 'adult' ? 'Adult TTE' : 'Paediatric TTE only');
        }
        await page.emulateMedia({ media: 'print' });
        await expect(page.locator('.review-banner')).toBeVisible();
        await expect(body.locator('[data-release-figure]').first()).toBeVisible();
        await page.emulateMedia({ media: 'screen' });
        await page.getByRole('link', { name: 'Back to Measurement Atlas' }).click();
        await expect(page.locator('#atlas-card-' + method.id)).toBeVisible();
      },
    );
  }
});
