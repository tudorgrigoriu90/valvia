import { expect, test } from '@playwright/test';
import { getContent } from '../../site/lib/content';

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
  test.setTimeout(90_000);
  const { navigation } = getContent();
  const topics = navigation.visibleNodes().filter((topic) => navigation.hasContent(topic.id));
  const pending = new Map(topics.map((topic) => [navigation.urlPath(topic.id), topic]));
  expect(pending.size).toBe(162);
  expect(topics.filter((topic) => topic.lastReviewed === '2026-12-23')).toHaveLength(105);
  expect(topics.filter((topic) => topic.lastReviewed === '2026-12-27')).toHaveLength(57);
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
        await response.dispose();
        expect(html, loc).not.toMatch(/class="[^"]*\b(?:review-banner|review-status--draft)\b[^"]*"/);
        const path = loc.slice(root.length);
        const topic = pending.get(path);
        if (topic) {
          expect(topic.status, path).toBe('published');
          expect(html, path).toContain('Last reviewed: ' + (topic.lastReviewed ?? 'missing'));
          pending.delete(path);
        }
        expect(html, loc).toContain('not validated to direct individual care');
      }),
    );
  }
  expect([...pending.keys()]).toEqual([]);
});
