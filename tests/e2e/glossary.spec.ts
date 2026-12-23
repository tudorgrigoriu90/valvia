import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// CH-62 (taxonomy 14.1): the glossary leaf lists every registered parameter, generated from content/parameters.
const GLOSSARY = 'reference-and-methodology/abbreviations-and-glossary/';

test('lists parameters with abbreviation, full name and unit', async ({ page }) => {
  await page.goto(GLOSSARY);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Abbreviations & glossary');
  const eroa = page.locator('#g-eroa');
  await expect(eroa.locator('dt')).toHaveText('EROA');
  await expect(eroa.locator('dd')).toContainText('Effective regurgitant orifice area');
  await expect(eroa.locator('dd')).toContainText('cm²');
  expect(await page.locator('.glossary__entry').count()).toBeGreaterThan(100);
});

test('is reachable from the reference category and has no accessibility violations', async ({ page }) => {
  await page.goto('reference-and-methodology/');
  await page.getByRole('link', { name: /Abbreviations/ }).click();
  await expect(page).toHaveURL(new RegExp(`${GLOSSARY}$`));
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

// CH-63 (taxonomy 14.2, 14.4): how values are shown and where they come from.
test('explains units, indexation and sources on their reference leaves', async ({ page }) => {
  await page.goto('reference-and-methodology/units-and-indexation-conventions/');
  await expect(page.getByRole('heading', { name: 'Values exactly as published' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Body surface area' })).toBeVisible();
  await page.goto('reference-and-methodology/about-the-sources/');
  await expect(page.getByRole('heading', { name: 'When societies disagree' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Previous recommendations', exact: true })).toBeVisible();
});

// CH-64 (taxonomy 14.3): key formulas, shown as published (no calculator).
test('lists key formulas with their sources and offers no calculator', async ({ page }) => {
  await page.goto('reference-and-methodology/key-formulas/');
  await expect(page.getByText('AVA = CSA(LVOT) × VTI(LVOT) / VTI(AV)')).toBeVisible();
  await expect(page.getByText('EROA = (6.28 × r² × Va) / peak V(regurgitant jet)')).toBeVisible();
  await expect(page.locator('main input:not([readonly]), main select, main textarea:not([readonly])')).toHaveCount(0);
});

test('B19: exercise ΔEROA has the same source range in the glossary and stress row', async ({ page }) => {
  await page.goto(`${GLOSSARY}#g-eroa-increase-with-exercise`);
  const delta = page.locator('#g-eroa-increase-with-exercise [data-glossary-note]');
  await expect(delta).toContainText('10–13 mm² = 0.10–0.13 cm²');
  await expect(delta).toContainText('0.12 cm² or 12 mm²');
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/#p-eroa-increase-with-exercise');
  await page.getByRole('button', { name: 'Show Stress echo values' }).click();
  const row = page.locator('#p-eroa-increase-with-exercise');
  await expect(row).toContainText('10–13 mm²');
  await expect(row).toContainText('0.10–0.13 cm²');
  await expect(row).toContainText('not a stand-alone intervention threshold');
});
