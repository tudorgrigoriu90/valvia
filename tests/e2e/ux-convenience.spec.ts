import { expect, test } from '@playwright/test';
const GLOSSARY = 'reference-and-methodology/abbreviations-and-glossary/';
const BASE_CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';
const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
test('U13: filter glossary, normalize primes and reveal filtered hash', async ({ page }) => {
  await page.goto(GLOSSARY);
  const input = page.getByLabel('Find an abbreviation or term');
  await input.fill('GLS');
  await expect(page.locator('.glossary__entry:visible').first()).toBeVisible();
  expect(await page.locator('.glossary__entry:visible').count()).toBeLessThan(214);
  await input.fill("E/e'");
  const count = await page.locator('[data-glossary-count]').textContent();
  await input.fill('E/e′');
  await expect(page.locator('[data-glossary-count]')).toHaveText(count ?? '');
  await input.fill('GLS');
  await page.evaluate(() => (location.hash = 'g-eroa'));
  await expect(page.locator('#g-eroa')).toBeVisible();
  await expect(input).toHaveValue('');
});
test('U13: glossary panel opens from row and closes back to its link', async ({ page }) => {
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/');
  const shortcut = page.locator('#p-eroa a[data-method-guides]');
  if (await shortcut.count()) await shortcut.click();
  const link = page.getByRole('link', { name: 'Glossary: EROA', exact: true }).first();
  await link.click();
  const panel = page.getByRole('dialog', { name: 'Glossary definition' });
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('Effective regurgitant orifice area');
  await panel.getByRole('button', { name: 'Close glossary' }).click();
  await expect(panel).toBeHidden();
  await expect(link).toBeFocused();
});
test('U14: two saved model positions, reordered, cleared independently of history', async ({ page }) => {
  for (const position of ['aortic', 'mitral']) {
    await page.goto(BASE_CATALOGUE + position + '/bioprosthetic/medtronic/mosaic/');
    await page.getByRole('button', { name: /^Save model:/ }).click();
    await expect(page.getByRole('button', { name: /^Remove saved model:/ })).toHaveAttribute('aria-pressed', 'true');
  }
  await page.goto('saved/');
  const section = page.getByRole('region', { name: 'Saved references' });
  await expect(section.getByRole('link')).toHaveCount(2);
  await expect(section.getByRole('link').first()).toContainText('Aortic');
  await section.getByRole('button', { name: /View all saved/ }).click();
  await section.getByRole('button', { name: /Up Mitral/ }).click();
  await expect(section.getByRole('link').first()).toContainText('Mitral');
  const records = await page.evaluate(() => JSON.parse(localStorage.getItem('valvia.saved') ?? '[]') as unknown[]);
  expect(records).toEqual([{ id: 'model:mitral-medtronic-mosaic' }, { id: 'model:aortic-medtronic-mosaic' }]);
  await section.getByRole('button', { name: 'Clear saved', exact: true }).click();
  await expect(section.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await section.locator('[data-saved-confirm-clear]').click();
  await expect(section).toContainText('Saved references cleared.');
});
test('U14: outdated saved section falls back to original topic', async ({ page }) => {
  await page.goto(MR);
  await page
    .locator('section.block')
    .first()
    .getByRole('button', { name: /^Save section:/ })
    .click();
  await expect(
    page
      .locator('section.block')
      .first()
      .getByRole('button', { name: /^Remove saved section:/ }),
  ).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => {
    const list = JSON.parse(localStorage.getItem('valvia.saved') ?? '[]') as { id: string; anchor: string }[];
    if (list[0]) list[0].anchor = 'retired-anchor';
    localStorage.setItem('valvia.saved', JSON.stringify(list));
  });
  await page.goto('saved/');
  const section = page.getByRole('region', { name: 'Saved references' });
  await expect(section).toContainText('Original section no longer exists');
  await expect(section.getByRole('link')).toHaveAttribute('href', new RegExp(MR + '$'));
});
test('U15: model row report includes only public route, build and source', async ({ page }) => {
  await page.goto(
    BASE_CATALOGUE + 'aortic/bioprosthetic/edwards/magna-ease-3300tfx/?query=private#size-23-tsui-2022-discharge',
  );
  const link = page.getByRole('link', { name: /Report a problem with Model-specific/ });
  await expect(link).toHaveAttribute('href', /size-23-tsui-2022-discharge/);
  const url = new URL((await link.getAttribute('href')) ?? '');
  expect(url.searchParams.get('page')).not.toContain('private');
  expect(url.searchParams.get('source')).toContain('Tsui');
  expect(url.searchParams.get('build')).toBeTruthy();
  await page.getByText('Copy report reference', { exact: true }).click();
  await expect(page.getByRole('textbox', { name: /^Public report reference:/ })).toHaveValue(
    /size-23-tsui-2022-discharge/,
  );
});
