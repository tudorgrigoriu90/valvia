import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { releaseRehearsal, isPublishedDraft } from '../../site/lib/release-rehearsal';
import { approvedAtlas, atlasIndex } from '../../site/lib/tte-atlas';
const approved = approvedAtlas();
const staged = !approved && isPublishedDraft() ? releaseRehearsal() : undefined;
const ids = approved ? atlasIndex().map((entry) => entry.id) : (staged?.methods.map((entry) => entry.id) ?? []);
test.skip(!approved && !staged, 'Atlas browser tests require a published catalogue');
const home = '[data-atlas-browser=home]';
test('both category modes expose identical eligible IDs, unique anchors, no leaf pictograms', async ({ page }) => {
  await page.goto('./');
  await page.locator('#acquisition-heading').click();
  const atlas = page.locator(home);
  await expect(atlas.getByRole('tab', { name: 'Clinical topic' })).toHaveAttribute('aria-selected', 'true');
  await expect(atlas.locator('[data-atlas-panel=clinical] [data-atlas-group]')).toHaveCount(approved ? 19 : 10);
  await expect(atlas.locator('[data-atlas-panel=technique] [data-atlas-group]')).toHaveCount(approved ? 14 : 7);
  for (const [tab, count] of [
    ['clinical', approved ? 271 : 24],
    ['technique', approved ? 378 : 28],
  ] as const) {
    const rows = atlas.locator('[data-atlas-panel=' + tab + '] [data-atlas-row]');
    await expect(rows).toHaveCount(count);
    expect(
      await rows.evaluateAll((nodes) => [...new Set(nodes.map((n) => n.getAttribute('data-atlas-row')))].sort()),
    ).toEqual([...ids].sort());
  }
  expect(await page.locator('[id]').evaluateAll((nodes) => nodes.length === new Set(nodes.map((n) => n.id)).size)).toBe(
    true,
  );
  await expect(atlas.locator('.atlas-method-link svg')).toHaveCount(0);
  await expect(atlas.locator('[data-atlas-panel=clinical] [data-atlas-group][open]')).toHaveCount(0);
  await atlas.getByRole('tab', { name: 'Clinical topic' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(atlas.getByRole('tab', { name: 'Measurement technique' })).toBeFocused();
  await expect(atlas.locator('[data-atlas-panel=technique]')).toBeVisible();
  const tee = atlas.getByRole('radio', { name: 'TEE', exact: true });
  if (approved) {
    const tte = atlas.getByRole('radio', { name: 'TTE', exact: true });
    await expect(tte).toBeChecked();
    await expect(atlas.getByRole('radio', { name: 'All', exact: true })).toHaveCount(0);
    await expect(tee).toBeVisible();
    await expect(tee).toBeDisabled();
    await expect(tee).toHaveAccessibleDescription(/under development/i);
    await atlas.getByText('Under development', { exact: true }).click();
    await tte.focus();
    await page.keyboard.press('ArrowRight');
    await expect(tte).toBeChecked();
    await expect(tee).not.toBeChecked();
    await expect(atlas.locator('[data-atlas-panel=technique]')).toBeVisible();
    await expect(atlas.locator('[data-atlas-empty]')).toBeHidden();
  } else {
    await tee.check();
    await expect(atlas.getByText('No TEE measurements are available in this collection.')).toBeVisible();
    await expect(atlas.locator('[data-atlas-group]:visible')).toHaveCount(0);
    await atlas.getByRole('button', { name: 'Show all modalities' }).click();
    await expect(atlas.getByRole('radio', { name: 'All', exact: true })).toBeChecked();
  }
  const q = atlas.getByRole('searchbox', { name: 'Search Atlas' });
  for (const text of ['e′', "e'", 'E/A', 'S′', 'LAVI', 'LVEDD']) {
    await q.fill(text);
    const results = atlas.locator('[data-atlas-search-results] [data-atlas-row]:visible');
    expect(await results.count()).toBeGreaterThan(0);
    expect(
      await results.evaluateAll(
        (nodes) => nodes.length === new Set(nodes.map((n) => n.getAttribute('data-atlas-row'))).size,
      ),
    ).toBe(true);
    await expect(q).toBeFocused();
  }
  await q.fill('LVEDD');
  await expect(atlas.locator('[data-atlas-search-results] [data-atlas-row=lvedd-2d-plax-adult]:visible')).toHaveCount(
    1,
  );
  await expect(
    atlas.locator('[data-atlas-search-results] [data-atlas-row=lv-linear-2d-psax-paediatric]:visible'),
  ).toHaveCount(1);
  await q.fill('not-a-method');
  await expect(atlas.getByText('No matching measurements')).toBeVisible();
  await atlas.locator('[data-atlas-clear]').click();
  await expect(atlas.locator('[data-atlas-panel=technique]')).toBeVisible();
  await expect(page.locator('[data-search] input')).toBeVisible();
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze())
      .violations,
  ).toEqual([]);
});
test('Back and Forward restore exact duplicate occurrence and filtered search; reload resets', async ({ page }) => {
  await page.goto('./');
  await page.locator('#categories-heading').click();
  await page.locator('#acquisition-heading').click();
  const atlas = page.locator(home);
  const group = atlas.locator('[data-atlas-panel=clinical] [data-atlas-group=diastolic]');
  await group.locator('summary').click();
  const duplicate = group.locator('[data-atlas-row=lavi-biplane-adult] a');
  await duplicate.scrollIntoViewIfNeeded();
  const priorScroll = await page.evaluate(() => window.scrollY);
  await duplicate.click();
  await expect(page).toHaveURL(/measurement-atlas\/lavi-biplane-adult\/$/);
  await page.goBack();
  await expect(duplicate).toBeFocused();
  await expect.poll(async () => Math.abs((await page.evaluate(() => window.scrollY)) - priorScroll)).toBeLessThan(30);
  await expect(group).toHaveAttribute('open', '');
  await expect(page.locator('[data-home-section=references]')).toHaveAttribute('open', '');
  await page.goForward();
  if (approved) await expect(page.locator('[data-atlas-code="M03"]')).toBeVisible();
  else await expect(page.locator('[data-release-method]')).toHaveAttribute('data-release-method', 'lavi-biplane-adult');
  await page.goBack();
  await expect(duplicate).toBeFocused();
  await atlas.getByRole('tab', { name: 'Measurement technique' }).click();
  await atlas.getByRole('radio', { name: 'TTE', exact: true }).check();
  await atlas.getByRole('searchbox', { name: 'Search Atlas' }).fill('LAVI');
  const hit = atlas.locator('[data-atlas-search-results] [data-atlas-row=lavi-biplane-adult] a');
  await hit.click();
  await page.goBack();
  await expect(hit).toBeFocused();
  await expect(atlas.getByRole('searchbox', { name: 'Search Atlas' })).toHaveValue('LAVI');
  await expect(atlas.getByRole('tab', { name: 'Measurement technique' })).toHaveAttribute('aria-selected', 'true');
  await expect(atlas.getByRole('radio', { name: 'TTE', exact: true })).toBeChecked();
  await page.reload();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  await page.locator('#acquisition-heading').click();
  await expect(atlas.getByRole('tab', { name: 'Clinical topic' })).toHaveAttribute('aria-selected', 'true');
  await expect(atlas.getByRole('radio', { name: approved ? 'TTE' : 'All', exact: true })).toBeChecked();
  await expect(atlas.getByRole('searchbox', { name: 'Search Atlas' })).toHaveValue('');
});
test('standalone list and Home direct canonical anchors reveal necessary group only', async ({ page }) => {
  for (const path of ['./#atlas-card-lavi-biplane-adult', 'measurement-atlas/#atlas-card-lavi-biplane-adult']) {
    await page.goto(path);
    await expect(page.locator('#atlas-card-lavi-biplane-adult')).toBeFocused();
    await expect(page.locator('[data-atlas-group][open]')).toHaveCount(1);
    await expect(page.locator('[data-atlas-group=atria][open]')).toHaveCount(1);
    await expect(page.locator('[data-atlas-tab=clinical]')).toHaveAttribute('aria-selected', 'true');
    const mode = approved && path.startsWith('./') ? 'TTE' : 'all';
    await expect(page.locator('[data-atlas-modality][value=' + mode + ']')).toBeChecked();
  }
});
test('expanded Atlas reflows at all required widths and both themes, including enlarged text', async ({ page }) => {
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('./');
      await page.locator('#acquisition-heading').click();
      await page
        .locator(home + ' [data-atlas-panel=clinical] [data-atlas-group] > summary')
        .first()
        .click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.evaluate(() => (document.documentElement.style.fontSize = '200%'));
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }
});
