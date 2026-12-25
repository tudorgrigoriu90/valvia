import { test, expect } from '@playwright/test';
import { existsSync } from 'node:fs';
import AxeBuilder from '@axe-core/playwright';
const live = existsSync('release/analysis-draft/publication.json');
test.skip(!live, 'No explicitly released analysis-only collection');
test('all 24 educational topics source-linked; incomplete acquisition methods stay absent', async ({
  page,
  request,
}) => {
  await page.goto('measurement-atlas/');
  await page.getByRole('link', { name: /Signal analysis previews/ }).click();
  await expect(page.locator('[data-signal-education] .topic-card')).toHaveCount(24);
  const paths = await page
    .locator('[data-signal-education] .topic-card')
    .evaluateAll((a) => a.map((e) => (e as HTMLAnchorElement).href));
  let panels = 0;
  for (const p of paths) {
    const r = await request.get(p);
    expect(r.status()).toBe(200);
    const h = await r.text();
    expect(h).toContain('Not yet clinically reviewed');
    expect(h).toContain('not complete acquisition methods');
    expect(h).toContain('noindex');
    panels += (h.match(/data-release-signal=/g) ?? []).length;
  }
  expect(panels).toBe(35);
  expect((await request.get('measurement-atlas/pulmonary-venous-flow-adult/')).status()).toBe(404);
  await page.locator('#analysis-pulmonary-venous-flow-adult').click();
  await expect(page.locator('[data-release-signal]')).toHaveCount(3);
  await expect(page.getByText('Analysis only · Adult TTE · Not clinically reviewed.', { exact: true })).toBeVisible();
  await page.setViewportSize({ width: 320, height: 820 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations,
  ).toEqual([]);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-release-signal]').first()).toBeVisible();
  await page.getByRole('link', { name: 'Back to signal analysis previews' }).click();
  await expect(page.locator('#analysis-pulmonary-venous-flow-adult')).toBeVisible();
});
