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

// CH-81: surgical aortic prostheses from ASE 2024 Table A4.
test('browses position → group → manufacturer → model in four taps and shows values by size', async ({ page }) => {
  await page.goto(CATALOGUE);
  await page.getByRole('link', { name: /^Aortic/ }).click();
  await page.getByRole('link', { name: /^Mechanical/ }).click();
  await page.getByRole('link', { name: /^St\. Jude Medical/ }).click();
  await page.getByRole('link', { name: /St\. Jude Medical Regent/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('St. Jude Medical Regent');
  const table = page.getByRole('table', { name: /St\. Jude Medical Regent: normal values by size/ });
  await expect(table.getByRole('columnheader')).toHaveText([/Size/, /PG/, /MG/, /EOA/]);
  const row = table.getByRole('row', { name: /^19 mm/ });
  await expect(row.getByRole('cell')).toHaveText(['20.6 ± 12', '11.0 ± 4.9', '1.6 ± 0.4']);
  await expect(page.locator('.source-chip summary')).toContainText('Table A4, p. 57');
});

test('model pages show caveats and have no detectable accessibility violations', async ({ page }) => {
  await page.goto(`${CATALOGUE}aortic/bioprosthetic/other/homograft/`);
  await expect(page.getByRole('list', { name: 'Notes' })).toContainText('As printed in the peak-gradient column');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('search finds a valve model by name', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('searchbox').fill('Trifecta');
  await expect(page.getByRole('link', { name: /Abbott Trifecta/ }).first()).toBeVisible();
});

// CH-82: surgical mitral prostheses from ASE 2024 Table A5.
test('shows surgical mitral prostheses with gradients, velocity, PHT and EOA', async ({ page }) => {
  await page.goto(`${CATALOGUE}mitral/mechanical/st-jude-medical/st-jude-medical/`);
  const table = page.getByRole('table', { name: /St\. Jude Medical: normal values by size/ });
  await expect(table.getByRole('columnheader')).toHaveText([/Size/, /PG/, /MG/, /velocity|Vmax|Peak/i, /PHT/, /EOA/]);
  await expect(table.getByRole('row', { name: /^23 mm/ }).getByRole('cell')).toHaveText([
    '–',
    '4.0',
    '1.5',
    '160',
    '1.0',
  ]);
});

// CH-83: transcatheter aortic valves (Tables A1–A3), native AS and valve-in-valve rows.
test('lists transcatheter aortic valves with native and valve-in-valve rows', async ({ page }) => {
  await page.goto(`${CATALOGUE}aortic/transcatheter/`);
  await expect(page.getByRole('link', { name: /Edwards/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Medtronic/ })).toBeVisible();
  await page.goto(`${CATALOGUE}aortic/transcatheter/edwards/sapien-3/`);
  const table = page.getByRole('table', { name: /SAPIEN 3: normal values by size/ });
  await expect(table.getByRole('row', { name: /^20 mm native aortic stenosis/ }).getByRole('cell')).toHaveText([
    '–',
    '16.23 ± 5.01',
    '1.22 ± 0.22',
    '0.42 ± 0.07',
  ]);
  await expect(table.getByRole('row', { name: /valve-in-valve, 1 year/ })).toContainText('33.93 ± 10.11');
});
