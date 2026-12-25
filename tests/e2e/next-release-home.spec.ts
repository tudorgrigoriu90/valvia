import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { HOME_SECTIONS } from '../../core/site/home-registry';
import { isPublishedDraft } from '../../site/lib/release-rehearsal';
const staged = isPublishedDraft();
test('ten independent sections and twelve neutral previews with seven development badges', async ({ page }) => {
  await page.goto('./');
  const sections = page.locator('[data-home-section]');
  await expect(sections).toHaveCount(10);
  expect(await sections.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-home-section')))).toEqual(
    HOME_SECTIONS.map((s) => s.key),
  );
  await expect(page.locator('[data-home-section][open]')).toHaveCount(0);
  await expect(page.locator('.home-section__status')).toHaveCount(7);
  for (const section of HOME_SECTIONS)
    await expect(page.locator('[data-home-section="' + section.key + '"] > summary')).toContainText(section.question);
  for (const section of HOME_SECTIONS.filter((s) => s.renderer === 'preview')) {
    const host = page.locator('[data-home-section="' + section.key + '"]');
    await host.locator(':scope > summary').click();
    if (staged && section.key === 'echo-by-view') {
      await expect(host.getByRole('link', { name: /Open Echo by View.*46 illustrated views/ })).toBeVisible();
      await expect(host.locator('.development-card')).toHaveCount(0);
      continue;
    }
    await expect(host.locator('.development-card')).toHaveCount(2);
    for (const card of await host.locator('.development-card').all()) {
      await card.locator('summary').first().click();
      await expect(card.locator('.development-badge')).toBeVisible();
      await expect(card.locator('svg')).toHaveAttribute('aria-hidden', 'true');
    }
  }
  await expect(page.locator('.development-card')).toHaveCount(staged ? 10 : 12);
  await expect(page.locator('[data-home-section=about] .development-badge')).toHaveCount(0);
  await page.reload();
  await expect(page.locator('[data-home-section][open]')).toHaveCount(6);
  // Preview data is nonclinical, does not create independent routes.
  await expect(page.locator('.development-card a[href*="/measurement-atlas/"]')).toHaveCount(staged ? 0 : 2);
});
test('migration preserves intentional old Home choices and independent new flags', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('valvia.home.sections.v1', JSON.stringify({ references: true, atlas: false }));
  });
  await page.goto('./');
  await expect(page.locator('[data-home-section=references]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-home-section=atlas]')).not.toHaveAttribute('open', '');
  await page.locator('#minimum-dataset-heading').click();
  await page.locator('#about-heading').click();
  await page.reload();
  await expect(page.locator('[data-home-section=minimum-dataset]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-home-section=about]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-home-section=references]')).toHaveAttribute('open', '');
  await expect(page.locator('[data-home-section=echo-pitfalls]')).not.toHaveAttribute('open', '');
});
test('About links retain trust anchors and no support solicitation by default', async ({ page }) => {
  await page.goto('./');
  await page.locator('#about-heading').click();
  await page.getByRole('link', { name: 'Meet the team' }).click();
  await expect(page.getByRole('heading', { name: 'The people behind Valvia' })).toBeVisible();
  await expect(page.locator('main')).toContainText('Free today. Free tomorrow. Free forever.');
  await expect(page.locator('main')).toContainText('Ovidiu');
  await expect(page.locator('main')).toContainText('Tudor');
  for (const id of ['intended-use', 'disclaimer', 'sources', 'how-values-are-shown', 'report'])
    await expect(page.locator('#' + id)).toBeVisible();
  await expect(page.getByRole('link', { name: /Support Valvia/ })).toHaveCount(0);
});
test('expanded development cards and status layout are accessible at 320px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('./');
  for (const s of HOME_SECTIONS.filter((s) => s.renderer === 'preview' || s.renderer === 'explorer'))
    await page.locator('[data-home-section="' + s.key + '"] > summary').click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(
    (await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze()).violations,
  ).toEqual([]);
});
test('all development disclosures reflow at 200 percent text size across four widths', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('./');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
      for (const section of document.querySelectorAll<HTMLDetailsElement>('[data-home-section],.development-card'))
        section.open = true;
    });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const explorer = page.locator('[data-valve-explorer=home]');
    await explorer.locator('[data-explorer-target]').selectOption('MR');
    await explorer.locator('[data-explorer-coexisting]').selectOption('TR');
    await expect(explorer.locator('[data-explorer-question]')).toHaveText(
      'How does Tricuspid regurgitation affect assessment of Mitral regurgitation?',
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await explorer.locator('[data-explorer-reset]').click();
    await expect(explorer.locator('[data-explorer-target]')).toBeFocused();
  }
});
