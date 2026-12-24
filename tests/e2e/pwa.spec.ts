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

// TS-05.3.2: all pages and search work offline after one online visit.

test('after one online visit, pages and search work in airplane mode', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await context.setOffline(true);
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/');
  await expect(page.getByRole('heading', { level: 1, name: /Primary MR: severity grading/ })).toBeVisible();
  await page.goto('./');
  await page.getByRole('combobox', { name: 'Search' }).fill('TAPSE');
  await expect(page.getByRole('search').getByRole('link').first()).toBeVisible();
  await context.setOffline(false);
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
  await expect(indicator).toHaveText('Offline: showing saved content.');
  await context.setOffline(false);
  await expect(indicator).toBeHidden();
});

test('a reinstalled release drops an obsolete cached safety result before serving offline content', async ({
  page,
  context,
}) => {
  test.setTimeout(150_000);
  await page.goto('./');
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    const old = await caches.open('valvia-obsolete-safety-fixture');
    const base = document.documentElement.dataset.base ?? '/';
    await old.put(
      `${base}valvular-heart-disease/aortic-valve-disease/aortic-stenosis/aortic-stenosis-discordant-grading/`,
      new Response('<h1>Obsolete non-severe AS outcome</h1>', { headers: { 'Content-Type': 'text/html' } }),
    );
    await registration.unregister();
  });
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto('./');
  await expect
    .poll(
      async () =>
        fresh.evaluate(async () => (await caches.keys()).includes('valvia-obsolete-safety-fixture')).catch(() => true),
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
