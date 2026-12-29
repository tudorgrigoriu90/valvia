import { downloadOffline } from './offline-helper';
import { expect, test } from '@playwright/test';

// TS-05.3.1: web app manifest ("Valvia"), icon, installability basics. Paths follow the build's base path.
const BASE = process.env.VALVIA_BASE ?? '/valvia/';

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  icons: { src: string; type: string; sizes: string; purpose?: string }[];
}

test('pages link a valid web app manifest scoped to the base path', async ({ page, request }) => {
  await page.goto('./');
  const href = await page.locator('link[rel="manifest"]').getAttribute('href');
  expect(href).toBe(`${BASE}manifest.webmanifest`);
  const response = await request.get('manifest.webmanifest');
  expect(response.status()).toBe(200);
  const manifest = (await response.json()) as Manifest;
  expect(manifest).toMatchObject({
    name: 'Valvia',
    short_name: 'Valvia',
    start_url: BASE,
    scope: BASE,
    display: 'standalone',
  });
  expect(manifest.icons.length).toBeGreaterThan(0);
  for (const icon of manifest.icons) expect((await request.get(icon.src.slice(BASE.length))).status()).toBe(200);
});

test('pages declare an icon and theme colour', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', `${BASE}icon.svg`);
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute('content', /#[0-9a-f]{6}/i);
});

// TS-05.3.2: all pages and search work offline after an explicit download.

test('after explicit download, pages and search work in airplane mode', async ({ page, context, baseURL }) => {
  const off = process.env.VALVIA_INSIGHTS_MODE !== 'active';
  const external: string[] = [];
  if (off) {
    context.on('request', (request) => {
      if (
        /^https?:/.test(request.url()) &&
        new URL(request.url()).origin !== new URL(baseURL ?? 'http://localhost').origin
      )
        external.push(request.url());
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
  }
  await downloadOffline(page);
  if (off) await expect(page.locator('[data-storage-touched],[data-insights]')).toHaveCount(0);
  await page.reload();
  await context.setOffline(true);
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/');
  await expect(page.getByRole('heading', { level: 1, name: /Primary MR: severity grading/ })).toBeVisible();
  await page.goto('./');
  await page.getByRole('combobox', { name: 'Search' }).fill('TAPSE');
  await expect(page.getByRole('search').getByRole('link').first()).toBeVisible();
  if (off) await expect(page.locator('[data-storage-touched],[data-insights]')).toHaveCount(0);
  await context.setOffline(false);
  if (off) {
    await page.goto('privacy/');
    await expect(page.locator('#analytics + p')).toContainText('statistics are off');
    await expect(page.locator('[data-ins-yes],[data-storage-touched],[data-insights]')).toHaveCount(0);
    expect(external).toEqual([]);
    expect(await context.cookies()).toEqual([]);
  }
});

// TS-05.3.3: the update prompt stays hidden on a first visit (shown only when a new version is waiting).

test('the update prompt is present but hidden on a first visit', async ({ page }) => {
  await page.goto('./');
  const prompt = page.locator('[data-update-prompt]');
  await expect(prompt).toHaveCount(1);
  await expect(prompt).toBeHidden();
  await expect(prompt.locator('button', { hasText: 'Refresh' })).toHaveCount(1);
});

// TS-05.3.4: offline indicator.

test('shows an offline indicator while the connection is lost', async ({ page, context }) => {
  await page.goto('./');
  const indicator = page.locator('[data-offline-indicator]');
  await expect(indicator).toBeHidden();
  await context.setOffline(true);
  await expect(indicator).toBeVisible();
  await expect(indicator).toHaveText('Offline. Some pages may be unavailable.');
  await context.setOffline(false);
  await expect(indicator).toBeHidden();
});

test('a reinstalled release drops an obsolete cached safety result before serving offline content', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  await downloadOffline(page);
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const old = await caches.open('valvia-deadbeef0001');
    const base = document.documentElement.dataset.base ?? '/';
    await old.put(base, new Response('Prior Valvia snapshot'));
    await old.put(
      `${base}valvular-heart-disease/aortic-valve-disease/aortic-stenosis/aortic-stenosis-discordant-grading/`,
      new Response('<h1>Obsolete non-severe AS outcome</h1>', { headers: { 'Content-Type': 'text/html' } }),
    );
    await registration.unregister();
    for (const name of await caches.keys()) if (name.startsWith('valvia-offline:')) await caches.delete(name);
  });
  await page.close();
  const fresh = await context.newPage();
  await downloadOffline(fresh);
  await expect
    .poll(
      async () => fresh.evaluate(async () => (await caches.keys()).includes('valvia-deadbeef0001')).catch(() => true),
      { timeout: 60_000 },
    )
    .toBe(false);
  await expect
    .poll(async () => fresh.evaluate(() => navigator.serviceWorker.controller !== null).catch(() => false), {
      timeout: 60_000,
    })
    .toBe(true);
  await context.setOffline(true);
  await fresh.goto('valvular-heart-disease/aortic-valve-disease/aortic-stenosis/aortic-stenosis-discordant-grading/');
  await expect(fresh.getByRole('heading', { level: 1, name: /discordant grading/ })).toBeVisible();
  await expect(fresh.getByText('Obsolete non-severe AS outcome')).toHaveCount(0);
  await context.setOffline(false);
});

test('fresh browsing never installs a worker or fills the offline cache', async ({ page }) => {
  const downloads: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).pathname === BASE + 'sw.js') downloads.push(request.url());
  });
  for (const path of ['./', 'privacy/', 'measurement-atlas/']) {
    await page.goto(path);
    if (path === 'privacy/') await expect(page.locator('[data-offline-enable]')).toBeEnabled();
    expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))).toBe(false);
    expect(await page.evaluate(() => caches.keys())).toEqual([]);
  }
  expect(downloads).toEqual([]);
});

test('removing the offline copy leaves separate preferences and unrelated caches intact', async ({ page }) => {
  await downloadOffline(page);
  await page.evaluate(async () => {
    await caches.open('valvia-other');
    await caches.open('valvia-offline:/other/:deadbeef0002');
    localStorage.setItem('valvia.society', 'esc');
  });
  await page.locator('[data-offline-disable]').click();
  await expect(page.locator('[data-offline-status]')).toContainText('Offline copy removed');
  await page.goto('./');
  expect(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))).toBe(false);
  expect(await page.evaluate(() => caches.keys())).toEqual(['valvia-other', 'valvia-offline:/other/:deadbeef0002']);
  expect(await page.evaluate(() => localStorage.getItem('valvia.society'))).toEqual('esc');
});

test('a warmed offline copy never inherits phrase consent or replays offline searches', async ({
  page,
  context,
  baseURL,
}) => {
  const origin = 'https://insights.invalid';
  test.skip(
    process.env.VALVIA_INSIGHTS_ORIGIN !== origin ||
      process.env.VALVIA_SITE !== 'https://fixture.invalid' ||
      process.env.VALVIA_INSIGHTS_MODE !== 'active' ||
      process.env.VALVIA_INSIGHTS_MISSES !== 'reviewed-v1',
    'Only the synthetic search wording fixture is eligible.',
  );
  expect(['localhost', '127.0.0.1']).toContain(new URL(baseURL ?? 'about:blank').hostname);
  const words: string[] = [];
  await context.route(origin + '/**', async (route) => {
    const req = route.request();
    expect([origin + '/v1/count', origin + '/v1/miss']).toContain(req.url());
    if (req.method() === 'POST' && req.url() === origin + '/v1/miss') {
      words.push((JSON.parse(req.postData() ?? '{}') as { query: string }).query);
    }
    await route.fulfill({
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': new URL(baseURL ?? 'about:blank').origin,
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST',
      },
    });
  });
  await downloadOffline(page);
  await page.evaluate(() => {
    localStorage.setItem(
      'valvia.insights.choice',
      JSON.stringify({ allowed: true, version: 'v1-00000000000000000000', expires: Date.now() + 86400000 }),
    );
  });
  await page.goto('./');
  expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
  async function submit(query: string) {
    const input = page.locator('#search-input');
    await input.fill(query);
    await input.press('Enter');
    await expect(page.locator('[data-search-status]')).toHaveText('No results');
  }
  await submit('UnlistedSyntheticOldConsent');
  expect(words).toEqual([]);

  await page.goto('privacy/');
  await page.locator('[data-ins-miss-yes]').click();
  await page.goto('./');
  await submit('UnlistedSyntheticOnline');
  await expect.poll(() => words).toEqual(['UnlistedSyntheticOnline']);

  await context.setOffline(true);
  await expect(page.locator('[data-offline-indicator]')).toBeVisible();
  await submit('UnlistedSyntheticOffline');
  await context.setOffline(false);
  await expect(page.locator('[data-offline-indicator]')).toBeHidden();
  await submit('UnlistedSyntheticAfterReconnect');
  await expect.poll(() => words).toEqual(['UnlistedSyntheticOnline', 'UnlistedSyntheticAfterReconnect']);

  await page.goto('privacy/');
  await page.locator('[data-ins-miss-no]').click();
  await page.goto('./');
  await submit('UnlistedSyntheticAfterWithdrawal');
  expect(words).toEqual(['UnlistedSyntheticOnline', 'UnlistedSyntheticAfterReconnect']);
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    'UnlistedSyntheticOffline',
  );
});
