import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// TS-04.1.2: design tokens, light/dark theme, base layout, draft banner (PO-3), CSP (ADR 0002); indexing (PO-10).

test('every page has the Valvia header, a main landmark and the disclaimer', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('banner').getByRole('link', { name: 'Valvia home' })).toBeVisible();
  await expect(page.getByRole('main')).toBeVisible();
  await expect(page.getByRole('contentinfo')).toContainText('Verify values against the original guideline');
});

test('pages declare a strict Content Security Policy and contain no inline scripts', async ({ page }) => {
  await page.goto('./');
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("object-src 'none'");
  expect(csp).not.toContain("'unsafe-inline'");
  // JSON-LD data blocks (CH-97) are never executed; every other script must come from a file.
  const inlineScripts = await page.locator('script:not([src]):not([type="application/ld+json"])').count();
  expect(inlineScripts).toBe(0);
  // Inline styles are allowed only when their SHA-256 hash is listed in style-src (CH-15).
  const styles = await page.locator('style').allTextContents();
  const hashes = await page.evaluate(async (texts) => {
    const out: string[] = [];
    for (const text of texts) {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      out.push(btoa(String.fromCharCode(...new Uint8Array(digest))));
    }
    return out;
  }, styles);
  for (const hash of hashes) expect(csp).toContain(`'sha256-${hash}'`);
});

test('pages may be indexed by search engines (PO-10); the 404 page may not', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await page.goto('./404.html');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
});

test('robots.txt admits every crawler and points to a sitemap of absolute page URLs', async ({ request, baseURL }) => {
  const robots = await (await request.get('robots.txt')).text();
  expect(robots).toMatch(/^User-agent: \*\nAllow: \/$/m);
  const sitemapUrl = /^Sitemap: (\S+)$/m.exec(robots)?.[1];
  expect(sitemapUrl).toMatch(/^https:\/\/.+\/sitemap\.xml$/);
  const sitemap = await (await request.get('sitemap.xml')).text();
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
  expect(locs.length).toBeGreaterThan(50);
  const root = sitemapUrl?.replace(/sitemap\.xml$/, '') ?? '';
  expect(locs).toContain(root);
  expect(locs.every((loc) => loc.startsWith(root))).toBe(true);
  expect(locs.some((loc) => loc.includes('404'))).toBe(false);
  // Every listed page is served (checked on a sample against the local server).
  const local = (loc: string): string => loc.slice(root.length);
  for (const loc of locs.slice(0, 5)) expect((await request.get(`${baseURL ?? ''}${local(loc)}`)).status()).toBe(200);
});

test('the reviewed Home page retains the site disclaimer and has no draft banner', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('.review-banner')).toHaveCount(0);
  await expect(page.locator('meta[name=description]')).toHaveAttribute(
    'content',
    'Look up echo reference values, find prosthetic valve data by model and size, and explore illustrated measurement guides. Free, with links to sources.',
  );
  await expect(page.getByRole('contentinfo')).toContainText('not validated to direct individual care');
  // The actual release inventory, rather than a legacy SEO phrase, verifies the clinical review scope.
  await page.getByRole('contentinfo').getByRole('link', { name: 'Content status' }).click();
  await expect(page.locator('p.lead')).toContainText(/\d+ reviewed, 0 in review, 0 draft\./);
  await expect(page.locator('main')).toContainText(/\d+ clinically reviewed TTE articles/);
});

test('follows the system dark mode', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  const light = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.emulateMedia({ colorScheme: 'dark' });
  const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(dark).not.toBe(light);
});

test('has no detectable accessibility violations (WCAG 2.2 AA) in light and dark mode', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.goto('./');
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations, `${colorScheme}: ${results.violations.map((v) => v.id).join(', ')}`).toEqual([]);
  }
});
