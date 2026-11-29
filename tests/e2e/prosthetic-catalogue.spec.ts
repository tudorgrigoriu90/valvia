import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// CH-80 (PO-9): prosthetic valve catalogue on node 4.1, browsed by position → group → manufacturer → model → size.
const CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';

test('the catalogue topic lists the four valve positions', async ({ page }) => {
  await page.goto('prosthetic-valves-and-valve-interventions/');
  await page.getByRole('link', { name: /Normal prosthetic valve values by model and size/ }).click();
  await expect(page).toHaveURL(new RegExp(`${CATALOGUE}$`));
  const section = page.getByRole('region', { name: 'Browse by valve position' });
  for (const position of ['Aortic', 'Mitral', 'Tricuspid', 'Pulmonary']) {
    await expect(section.getByText(position, { exact: true })).toBeVisible();
  }
  await expect(section).toContainText('nothing is calculated');
});

test('the catalogue topic has no detectable accessibility violations', async ({ page }) => {
  await page.goto(CATALOGUE);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});
