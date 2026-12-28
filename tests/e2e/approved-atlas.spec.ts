import { downloadOffline } from './offline-helper';
import { AxeBuilder } from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { approvedAtlas, atlasIndex } from '../../site/lib/tte-atlas';

const directory = 'measurement-atlas/';
const analysis = directory + 'analysis/';
const v21 = directory + 'prosthetic-tr-colour/';
const stale =
  /data-release-(?:method=|signal=)|data-review-item|atlas-home-review|Not (?:yet )?clinically reviewed|Signal analysis previews|pending clinical validation|PRIVATE SME REVIEW DRAFT/i;

test('all approved TTE articles replace the previous catalogue and resolve from both browser surfaces', async ({
  request,
}) => {
  test.setTimeout(90_000);
  expect(approvedAtlas()).toBe(true);
  const rows = atlasIndex();
  expect(rows).toHaveLength(164);
  expect(new Set(rows.map((entry) => entry.route)).size).toBe(164);
  const home = await (await request.get('./')).text();
  const index = await (await request.get(directory)).text();
  const signals = await (await request.get(analysis)).text();
  const sitemap = await (await request.get('sitemap.xml')).text();
  const worker = await (await request.get('sw.js')).text();
  expect(home).not.toMatch(/atlas-home-review|Measurement Atlas is an unreviewed educational preview/);
  const checkPublic = (body: string, route: string) => {
    expect(body, route).not.toMatch(stale);
    expect(body, route).not.toMatch(/class="review-banner"|name="robots" content="noindex"/);
    expect(body, route).toContain('rel="canonical"');
    expect(sitemap, route).toContain('/' + route + '</loc>');
    expect(worker, route).toContain('/' + route);
  };
  checkPublic(index, directory);
  checkPublic(signals, analysis);
  for (const { id, code, route } of rows) {
    const path = route.slice(1);
    expect(home, code).toContain('id="atlas-card-' + id + '"');
    expect(index, code).toContain('id="atlas-card-' + id + '"');
    if (code.startsWith('S')) expect(signals, code).toContain('id="analysis-' + id + '"');
    const response = await request.get(path);
    expect(response.status(), code).toBe(200);
    const html = await response.text();
    await response.dispose();
    checkPublic(html, path);
    expect(html, code).toContain('data-atlas-code="' + code + '"');
    expect(html, code).toContain('data-pagefind-body');
    expect(html, code).toMatch(/data-acquisition|<iframe/);
    expect(html, code).not.toMatch(/@@asset:|@path_\d+@/);
  }
  for (const id of [
    'serial-av',
    'stroke-loss',
    'stress-level',
    'baffle',
    'paed-apical-ventricles',
    'paed-inflow',
    'paed-mitral-tdi',
  ]) {
    expect((await request.get(directory + id + '/')).status()).toBe(404);
  }
});

test('V21 starts on the rotated plane with shadow and keeps the selected plane when switching layers', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(v21);
  const art = page.locator('[data-atlas-code="V21"] [data-acquisition]');
  await expect(art).toHaveAttribute('data-vf-active', '');
  const plane = art.getByRole('button', { name: 'Rotated plane' });
  const start = art.getByRole('button', { name: 'Starting plane' });
  const shadow = art.getByRole('button', { name: 'Acoustic shadow' });
  await expect(plane).toHaveAttribute('aria-pressed', 'true');
  await expect(shadow).toHaveAttribute('aria-pressed', 'true');
  const actualImage = art.locator('.vf-window svg > image').first();
  const rotated = await actualImage.evaluate((el: SVGImageElement) => el.href.baseVal);
  expect(rotated).toBeTruthy();
  await start.click();
  await expect(start).toHaveAttribute('aria-pressed', 'true');
  expect(await actualImage.evaluate((el: SVGImageElement) => el.href.baseVal)).not.toBe(rotated);
  await expect(shadow).toHaveAttribute('aria-pressed', 'true');
  await shadow.click();
  await expect(shadow).toHaveAttribute('aria-pressed', 'false');
  await expect(art.locator('[clip-path*="clipv21"]')).toHaveCount(0);
  await plane.click();
  await shadow.click();
  await expect(art.locator('[clip-path*="clipv21"]').first()).toBeAttached();
  await art.getByRole('button', { name: 'Clean', exact: true }).click();
  await expect(shadow).toHaveCount(0);
  await art.getByRole('button', { name: 'Labels', exact: true }).click();
  await expect(plane).toHaveAttribute('aria-pressed', 'true');
  await expect(shadow).toHaveAttribute('aria-pressed', 'true');
  await art.getByRole('button', { name: 'Measurements', exact: true }).click();
  await art.getByRole('button', { name: 'Compare views' }).click();
  await expect(art.locator('.vf-window')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await expect(page.locator('.review-banner')).toHaveCount(0);
  const audit = await new AxeBuilder({ page })
    .include('[data-atlas-page]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(audit.violations).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(art.locator('svg').first()).toBeVisible();
  await expect(art.locator('button:visible')).toHaveCount(0);
});

test('custom articles preserve their starting measurements and specialised layouts', async ({ page }) => {
  test.setTimeout(90_000);
  const index = atlasIndex();
  for (const code of ['M01', 'M08', 'M09', 'M05', 'M06', 'M10', 'S13']) {
    const entry = index.find((row) => row.code === code);
    if (!entry) throw Error('Missing template ' + code);
    await page.goto(entry.route.slice(1));
    const host = page.locator('[data-atlas-code="' + code + '"]');
    const illustration = host.frameLocator('iframe');
    await expect(illustration.locator('main')).toBeVisible();
    await expect(illustration.locator('body')).not.toContainText(stale);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    if (code === 'S13') {
      // The external strain controller must still run under the site's CSP.
      await illustration.locator('#mvc').click();
      await expect(illustration.locator('#clock')).toHaveText('0 ms');
      await illustration.locator('#avc').click();
      await expect(illustration.locator('#clock')).toHaveText('360 ms');
    }
    if (code === 'M01' || code === 'M08' || code === 'M09') {
      const measurement = illustration.locator(code === 'M01' ? '#edd' : code === 'M08' ? '#esd' : '#all');
      await expect(measurement).toBeChecked();
      await illustration.locator('label[for="teaching"]').first().click();
      await expect(illustration.locator('#teaching')).toBeChecked();
      await expect(measurement).toBeChecked();
    }
  }
});

test('distinct VTI acquisitions and PHT time endpoints survive offline navigation', async ({ page, context }) => {
  test.setTimeout(120_000);
  await downloadOffline(page);
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  try {
    await page.goto(directory + 'mitral-dvi/');
    await expect(page.locator('[data-atlas-code="F06"]')).toContainText('VTI(MV, CW) / VTI(LVOT, PW)');
    await page.goto(directory + 'mitral-lvot-vti/');
    const native = page.locator('[data-atlas-code="V08"]');
    await expect(native).toContainText('PW Doppler at the open mitral leaflet tips');
    await native.locator('[data-vf="view"][data-option="2"]').click();
    await expect(native.locator('[data-vf="panel"][data-option="1"]')).toHaveAttribute('aria-pressed', 'true');
    await page.goto(analysis + 'rheumatic-ms-cw-adult/');
    await expect(page.locator('[data-signal]')).toContainText('From 2.15 m/s to 1.52 m/s → PHT 154 ms');
    await page.goto(analysis + 'native-ar-cw-adult/');
    await expect(page.locator('[data-signal]')).toContainText('From 4.60 m/s to 3.25 m/s → PHT 254 ms');
    await expect(page.locator('.review-banner')).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});
