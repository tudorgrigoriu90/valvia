import { expect, test } from '@playwright/test';
test('yellow-ribbon teaching and measurement remain exact after frame changes, two-way link, zoom and print', async ({
  page,
}) => {
  await page.goto('echo-by-view/tte/09/?frame=09D&mode=teaching&structure=lv');
  await expect(page.locator('.review-banner')).toContainText('Not yet clinically reviewed');
  await expect(page.locator('[data-release-label-frame="09D"] [data-release-label="lv"]')).toHaveClass(
    /callout-selected/,
  );
  await page.locator('[data-release-mode="measurement"]').click();
  const gate = page.locator('[data-release-figure="mitral-inflow-pw-09d"]');
  await expect(gate).toBeVisible();
  await expect(page.locator('[data-release-label-frame="09D"]')).toBeHidden();
  const src = await gate.locator('img').getAttribute('src');
  const shape = await gate.locator('svg').innerHTML();
  await page.locator('[data-release-method-frame="09D"][data-release-method-id="mitral-e-a-adult"] a').click();
  await expect(page).toHaveURL(/measurement-atlas\/mitral-e-a-adult\/\?fromview=09D/);
  await expect(gate.locator('img')).toHaveAttribute('src', src ?? '');
  expect(await gate.locator('svg').innerHTML()).toEqual(shape);
  await page.locator('[data-release-return-view]').click();
  await expect(page).toHaveURL(/frame=09D&mode=measurement/);
  await page.locator('[data-release-frame="09A"]').click();
  await expect(gate).toBeHidden();
  await page.locator('[data-release-mode="clean"]').click();
  await page.locator('[data-release-zoom="in"]').click();
  await page.locator('[data-release-zoom="reset"]').click();
  await page.locator('details[data-release-comparison] summary').click();
  await page.locator('[data-release-compare-frame]').selectOption('15B');
  await expect(page.locator('[data-release-compare-other]')).toBeVisible();
  await expect(page.locator('[data-release-compare-link]')).toHaveAttribute('href', /tte\/15\/\?frame=15B$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)).toBe(false);
  await page.goto('measurement-atlas/lavi-biplane-adult/');
  await expect(page.locator('[data-release-figure]')).toHaveCount(2);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-release-figure="lavi-a4c-15b"] svg')).toBeVisible();
  await expect(page.locator('.review-banner')).toBeVisible();
});
test('three pre-existing exact reference associations retain the canonical return links', async ({ page }) => {
  for (const row of [
    {
      path: 'chamber-size-and-function/left-ventricle/lv-dimensions-and-volumes/',
      key: 'lv-dimensions-and-volumes/normal-values-2d/p-lvedd',
      id: 'lvedd-2d-plax-adult',
    },
    {
      path: 'chamber-size-and-function/left-atrium/',
      key: 'left-atrium/la-volume-grading/p-la-volume-index',
      id: 'lavi-biplane-adult',
    },
    {
      path: 'chamber-size-and-function/right-ventricle/rv-systolic-function/',
      key: 'rv-systolic-function/ase-2025-grading/ase-2025-grading--tapse--1',
      id: 'tapse-mmode-adult',
    },
  ]) {
    await page.goto(row.path);
    const link = page.locator(`[data-measure-reference="${row.key}"]`);
    await expect(link).toHaveCount(1);
    const href = await link.getAttribute('href');
    if (!href) throw new Error('Missing established reference link');
    await page.goto(href);
    await expect(page.locator('[data-release-method]')).toHaveAttribute('data-release-method', row.id);
    await expect(page.locator('[data-return-reference]')).toBeVisible();
    await expect(page.locator('[data-related-reference]')).toHaveCount(1);
  }
  await page.goto('measurement-atlas/lv-linear-2d-psax-paediatric/');
  await expect(page.locator('[data-release-origin]')).toHaveCount(2);
  await expect(page.locator('[data-related-reference]')).toHaveCount(0);
  await expect(page.locator('article')).toContainText(
    'No adult, neonatal, preterm or M-mode reference model substitution',
  );
});
test('rehearsal stays unindexable and private review routes are absent', async ({ page, request }) => {
  await page.goto('echo-by-view/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await expect(page.locator('html')).toHaveAttribute('data-private-atlas-preview', 'true');
  await expect(page.locator('.release-grid li')).toHaveCount(46);
  expect((await request.get('imaging-review/')).status()).toBe(404);
  expect((await request.get('visual-standard-review/')).status()).toBe(404);
  expect((await request.get('sw.js')).status()).toBe(404);
});
