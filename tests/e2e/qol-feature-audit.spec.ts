import { expect, test } from '@playwright/test';

const FINDER = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';
const MAGNA = FINDER + 'aortic/bioprosthetic/edwards/magna-ease-3300tfx/';
const IE = 'valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/';
const DIA = 'diastolic-function-and-filling-pressures/diastolic-special-populations/';
const GL = 'reference-and-methodology/abbreviations-and-glossary/';

test('Q1 Q2 F6: missing size survives reconstructed return, named back skips row navigation', async ({ page }) => {
  await page.goto(FINDER);

  await page.locator('[data-finder-query]').fill('Magna Ease 22');
  await expect(page.locator('[data-finder-results]')).toContainText('No exact 22 mm row');
  await page.locator('[data-finder-results] a').first().click();
  await expect(page.locator('[data-row-back]')).toHaveText('Back to results');
  await page.locator('[data-row-back]').click();
  await expect(page.locator('[data-finder-results]')).toContainText('No exact 22 mm row');
  await page.locator('[data-finder-query]').fill('Magna Ease 23');
  await expect(page.locator('[data-finder-results] a[href*="size-23"]')).toHaveCount(3);
  await page.locator('[data-finder-results] a[href*="size-23"]').first().click();
  await expect(page.locator('[data-row-focus]')).toBeVisible();
  await page.locator('[data-row-focus]').click();
  await expect(page.locator('[data-catalogue-row-view]')).toHaveAttribute('data-selected-row-view', '');
  await page.locator('[data-row-view-select]').selectOption('size-23-tsui-2022-discharge');
  await page.locator('[data-row-view-all]').click();
  await expect(page.locator('[data-row-back]')).toHaveText('Back to results');
  await page.locator('[data-row-back]').click();
  await expect(page.locator('[data-finder-results] a[href*="size-23"]')).toHaveCount(3);
  await page.goto(MAGNA + '#size-23-tsui-2022-discharge');
  await expect(page.locator('[data-row-back]')).toHaveText('Open valve finder');
  await page.locator('[data-row-focus]').click();
  await expect(page.locator('[data-row-view-select]')).toHaveValue('size-23-tsui-2022-discharge');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('[data-row-focus]')).toBeHidden();
});

test('Q3 Q4 Q5 Q6: open tabs reconcile saves, collapse collection, confirm clearing', async ({ page, context }) => {
  const model = page;
  const topic = await context.newPage();
  const home = await context.newPage();
  await model.goto(MAGNA);
  await topic.goto(IE);
  await home.goto('saved/');
  await model.getByRole('button', { name: /^Save model:/ }).click();
  const button = topic.locator('#other-indications [data-save-id]');
  await expect(button).toHaveAccessibleName(/Save section: Other/);
  await button.click();
  const saved = home.locator('[data-saved-links]');
  await expect(saved.locator('ol a')).toHaveCount(2);
  await saved.locator('[data-saved-more]').click();
  await saved.locator('[data-saved-clear]').click();
  await expect(saved.locator('[data-saved-cancel]')).toBeFocused();
  await saved.locator('[data-saved-cancel]').click();
  await expect(saved.locator('ol a')).toHaveCount(2);
  await saved.locator('[data-saved-clear]').click();
  await saved.locator('[data-saved-confirm-clear]').click();
  await expect(saved).toContainText('Saved references cleared.');
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  await expect(model.locator('[data-save-id]')).toHaveAttribute('aria-pressed', 'false');
});

test('Q7 F2 Q10: age-aware linked parameters and named sibling algorithms', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  const query = page.locator('[data-search] input[type=search]');
  await query.fill('TAPSE');
  await expect(page.locator('[data-search-other]')).toContainText('Adults only');
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await query.fill('AF');
  await expect(page.locator('[data-search-algorithms]')).toContainText('AF');
  await page.goto(DIA);
  const choices = page.locator('[data-jump-algorithms]');
  await choices.locator('summary').click();
  await expect(choices.locator('a')).toHaveCount(3);
  await choices.locator('a[href="#af-lap-pathway"]').click();
  await expect(page).toHaveURL(/#af-lap-pathway$/);
  await page.goto('algorithms/');
  expect(await page.locator('main ul a').count()).toBe(34);
});

test('Q8 F3 F5: exact glossary, canonical section copy, exact document reuse', async ({ page }) => {
  await page.goto(GL);
  await page.locator('[data-glossary-filter]').fill('AR');
  await expect(page.locator('.glossary__entry:visible').first().locator('[data-glossary-match]')).toHaveText(
    'Whole word',
  );
  await page.goto(IE + '?query=private#other-indications');
  const section = page.locator('#other-indications');
  await section.locator('[data-section-share] summary').click();
  await section.locator('[data-section-copy]').click();
  await expect(section.locator('[data-section-copy-status]')).toContainText(
    /Section link copied|Copy this section link/,
  );
  await section.locator('.source-chip summary').first().click();
  await section.getByRole('link', { name: 'Used elsewhere in Valvia' }).first().click();
  await expect(page).toHaveURL(/sources-in-use\/#/);
  await expect(page.locator('main h1')).toHaveText('Sources used in Valvia');
  await page.goBack();
  await expect(section.getByRole('link', { name: 'Used elsewhere in Valvia' }).first()).toBeFocused();
});

test('F4: saved-only filter is explicit and bounded', async ({ page }) => {
  await page.goto(IE);
  await page.locator('#other-indications [data-save-id]').click();
  await page.goto('whats-new/');
  await page.locator('[data-change-saved]').check();
  await expect(page.locator('[data-change-count]')).toContainText(/changes/);
  expect(await page.locator('.change:visible [data-change-saved-count]:visible').count()).toBe(
    await page.locator('.change:visible').count(),
  );
});

test('Q4: 5, 10, 25 and 100 saved references remain a bounded preview and permit search', async ({ page }) => {
  await page.goto('saved/');
  const heights: number[] = [];
  for (const count of [5, 10, 25, 100]) {
    await page.evaluate(async (count) => {
      const response = await fetch((document.documentElement.dataset.base ?? '/') + 'saved-destinations.json');
      const data = (await response.json()) as { destinations: { id: string; sections: Record<string, string> }[] };
      const refs = data.destinations
        .filter((entry) => Object.keys(entry.sections).length)
        .slice(0, count)
        .map((entry) => ({ id: entry.id, anchor: Object.keys(entry.sections)[0] }));
      localStorage.setItem('valvia.saved', JSON.stringify(refs));
    }, count);
    await page.reload();
    await expect(page.locator('[data-saved-links] ol a')).toHaveCount(3);
    await expect(page.locator('[data-saved-more]')).toHaveText('View all saved (' + String(count) + ')');
    const box = await page.locator('#saved-heading').boundingBox();
    if (!box) throw new Error('Missing category heading');
    heights.push(box.y);
  }
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(3);
  await page.locator('[data-saved-more]').click();
  await expect(page.locator('[data-saved-links] ol a')).toHaveCount(100);
  await page.locator('[data-saved-filter]').fill('nonexistent term');
  await expect(page.locator('[data-saved-links] ol a')).toHaveCount(0);
  await page.locator('[data-saved-filter]').fill('');
  await expect(page.locator('[data-saved-links] ol a')).toHaveCount(100);
});
