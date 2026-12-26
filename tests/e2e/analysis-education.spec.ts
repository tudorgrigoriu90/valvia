import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
import { approvedAtlas } from '../../site/lib/tte-atlas';
const approved = approvedAtlas();
const live = existsSync('release/analysis-draft/publication.json');
test.skip(!approved && !live, 'Analysis collection is absent');
test('24 signal articles remain reachable with working figure, print and return controls', async ({
  page,
  request,
}) => {
  await page.goto('measurement-atlas/');
  await page
    .getByRole('link', { name: /^Signal analysis/ })
    .first()
    .click();
  const links = approved ? 'a[id^=analysis-]' : '[data-signal-education] .topic-card';
  await expect(page.locator(links)).toHaveCount(24);
  const paths = await page.locator(links).evaluateAll((a) => a.map((e) => (e as HTMLAnchorElement).href));
  let panels = 0;
  for (const p of paths) {
    const r = await request.get(p);
    expect(r.status()).toBe(200);
    const h = await r.text();
    if (approved) {
      expect(h).toContain('data-atlas-code="S');
      expect(h).toMatch(/data-signal|<iframe/);
      expect(h).not.toContain('not complete acquisition methods');
      expect(h).not.toContain('Not yet clinically reviewed');
    } else {
      expect(h).toContain('Not yet clinically reviewed');
      expect(h).toContain('not complete acquisition methods');
      expect(h).toContain('noindex');
      panels += (h.match(/data-release-signal=/g) ?? []).length;
    }
  }
  if (!approved) expect(panels).toBe(35);
  expect((await request.get('measurement-atlas/pulmonary-venous-flow-adult/')).status()).toBe(404);
  await page.locator('#analysis-pulmonary-venous-flow-adult').click();
  if (approved) {
    await expect(page.locator('[data-atlas-code="S01"]')).toBeVisible();
    await expect(page.locator('[data-signal][data-vf-active] [data-vf=panel]')).toHaveCount(3);
    await expect(page.locator('.review-banner')).toHaveCount(0);
  } else {
    await expect(page.locator('[data-release-signal]')).toHaveCount(3);
    await expect(page.getByText('Analysis only · Adult TTE · Not clinically reviewed.', { exact: true })).toBeVisible();
  }
  await page.setViewportSize({ width: 320, height: 820 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations,
  ).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator(approved ? '[data-signal] svg' : '[data-release-signal]').first()).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('link', { name: /Back to signal analysis/i }).click();
  await expect(page.locator('#analysis-pulmonary-venous-flow-adult')).toBeVisible();
});
