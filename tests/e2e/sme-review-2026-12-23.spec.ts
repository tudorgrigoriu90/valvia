import { expect, test } from '@playwright/test';

const CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';

test('SME #13 review is scoped to the approved supplemental cohorts and no clinical thresholds', async ({ page }) => {
  await page.goto(CATALOGUE + 'mitral/bioprosthetic/medtronic/hancock-ii/');
  await expect(page.locator('.review-status')).toContainText('Supplemental study observations reviewed by SME');
  await expect(page.locator('tbody')).toContainText('SME reviewed · Study observation');
  await expect(page.getByText(/Supplemental study observations, not society-endorsed normal values/)).toBeVisible();
  await page.goto(CATALOGUE + 'aortic/bioprosthetic/other/homograft/');
  await expect(page.locator('tbody')).toContainText('SME reviewed · Study observation');
  await page.goto(CATALOGUE + 'aortic/bioprosthetic/edwards/magna-ease-3300tfx/');
  await expect(page.locator('.review-status')).toContainText('Supplemental study observations reviewed by SME');
});

test('SME approval includes the amended clinical content', async ({ page }) => {
  await page.goto('chamber-size-and-function/left-ventricle/lv-wall-thickness-mass-and-geometry/');
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
  await page.goto('chamber-size-and-function/right-ventricle/rv-dimensions/');
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
  await page.goto(
    'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/',
  );
  await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-23');
});

test('all sitemap pages serve and reviewed clinical pages retain approval', async ({ request, baseURL }) => {
  test.setTimeout(60_000);
  const robots = await (await request.get('robots.txt')).text();
  const sitemapUrl = /^Sitemap: (\S+)$/m.exec(robots)?.[1];
  if (!sitemapUrl) throw new Error('Missing sitemap');
  const root = sitemapUrl.replace(/sitemap\.xml$/, '');
  const sitemap = await (await request.get('sitemap.xml')).text();
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1] ?? '');
  expect(locs.length).toBeGreaterThan(300);
  for (let i = 0; i < locs.length; i += 12) {
    await Promise.all(
      locs.slice(i, i + 12).map(async (loc) => {
        const response = await request.get(`${baseURL ?? ''}${loc.slice(root.length)}`);
        expect(response.status(), loc).toBe(200);
        const html = await response.text();
        if (loc.includes('/transposition/')) expect(html, loc).toContain('Draft: not yet clinically reviewed');
        if (
          /Last reviewed: 2026-12-23|Supplemental study observations reviewed by SME/.test(html) &&
          !loc.includes('/transposition/')
        ) {
          expect(html, loc).not.toMatch(/class="[^"]*\breview-status--draft\b[^"]*"/);
        }
        expect(html, loc).toContain('not validated to direct individual care');
      }),
    );
  }
});
