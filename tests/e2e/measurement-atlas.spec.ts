import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { hasErrors, loadContent } from '../../core/content/loader';
import { figureName, visibleMethods, publishedFigure, publicPreviewMethod } from '../../core/measurements/atlas';
import { buildNavigation } from '../../core/navigation/tree';

const { bundle, problems } = loadContent(process.cwd());
if (hasErrors(problems)) throw new Error('Invalid content used by Atlas tests');
const navigation = buildNavigation(bundle.topics);
const visible = visibleMethods(bundle.measurements.values(), false);
const pending = visible.some(publicPreviewMethod);
const directory = 'measurement-atlas/';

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
    expect(html).not.toContain(directory + method.id);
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
    await expect(home.locator('a')).toHaveCount(1);
    await expect(
      home.getByText('Illustrated guidance for acquiring and measuring echocardiographic parameters.'),
    ).toBeVisible();
    await home.getByRole('link', { name: 'Measurement Atlas' }).click();
    await expect(page).toHaveURL(new RegExp('/measurement-atlas/$'));
    await expect(page.locator('.topic-list a[id^="atlas-card-"]')).toHaveCount(visible.length);
    const card = page.locator('#atlas-card-' + method.id);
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
    for (const age of ['Adults', 'Children']) {
      await page.getByRole('button', { name: age, exact: true }).click();
      if (age === 'Children') await expect(body).toBeHidden();
      else await expect(body).toBeVisible();
      for (const mode of ['TEE', 'Stress echo']) {
        await page.getByRole('button', { name: mode, exact: true }).click();
        await expect(body).toBeHidden();
        await expect(page.locator('[data-atlas-scope-notice]')).toBeVisible();
        await page.getByRole('button', { name: age, exact: true }).click();
      }
    }
    await page.goto(path);
    await expect(body).toBeHidden();
    await page.emulateMedia({ media: 'print' });
    await expect(body).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    await page.getByRole('button', { name: 'Show Adults (TTE)' }).click();
    await expect(body).toBeVisible();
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
    test.setTimeout(60_000);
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
