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
    await expect(section.locator('.topic-list').getByText(position, { exact: true })).toBeVisible();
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
  const positions = page.getByRole('region', { name: 'Browse by valve position' });
  await positions.getByRole('link', { name: /^Aortic/ }).click();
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
  await expect(page.getByRole('list', { name: 'Notes' })).toContainText(
    'Table A4 prints this value one column to the right',
  );
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('search finds a valve model by name', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('combobox').fill('Trifecta');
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
  await expect(table.getByRole('rowgroup').nth(1)).toContainText('Native aortic stenosis');
  await expect(table.getByRole('row', { name: /^20 mm/ }).getByRole('cell')).toHaveText([
    '–',
    '16.23 ± 5.01',
    '1.22 ± 0.22',
    '0.42 ± 0.07',
  ]);
  await expect(table.getByRole('rowgroup').nth(2)).toContainText('Valve-in-valve, 1 year after the procedure');
  await expect(table.getByRole('rowgroup').nth(2)).toContainText('33.93 ± 10.11');
});

// CH-84: SAPIEN in the mitral position (Table A6) and pulmonary prostheses (Table A7).
test('shows transcatheter mitral values per study and setting, with the limited-data note', async ({ page }) => {
  await page.goto(`${CATALOGUE}mitral/transcatheter/edwards/sapien-mitral-position/`);
  const table = page.getByRole('table', { name: /SAPIEN \(mitral position\)/ });
  await expect(table.getByRole('row', { name: /^All sizes \(Guerrero et al\.\) valve-in-MAC/ })).toContainText(
    '6 (4–8)',
  );
  await expect(table.getByRole('row', { name: /^23 mm valve-in-MAC/ })).toContainText('8');
  await expect(page.getByRole('list', { name: 'Notes' })).toContainText('Limited data, no SD reported.');
});

test('shows pulmonary prostheses with limits and medians as printed', async ({ page }) => {
  await page.goto(`${CATALOGUE}pulmonary/`);
  await expect(page.getByRole('link', { name: /^Mechanical/ })).toBeVisible();
  await page.goto(`${CATALOGUE}pulmonary/bioprosthetic/other/homograft/`);
  await expect(page.getByRole('row', { name: /^Not specified/ }).getByRole('cell')).toHaveText([
    '< 25',
    '< 15',
    '< 2.5',
  ]);
  await page.goto(`${CATALOGUE}pulmonary/mechanical/st-jude-medical/st-jude-medical/`);
  await expect(page.getByRole('row', { name: /^21 mm/ }).getByRole('cell')).toHaveText([
    '20 (19–21)',
    '12 (11–13)',
    '2.2',
    '98 (85–110)',
    '1.73',
  ]);
});

// CH-86: tricuspid prostheses (Tables A8–A9).
test('shows tricuspid prostheses: surgical by model and size, transcatheter ViV/ViR', async ({ page }) => {
  await page.goto(`${CATALOGUE}tricuspid/`);
  for (const group of ['Bioprosthetic', 'Mechanical', 'Transcatheter']) {
    await expect(page.getByRole('link', { name: new RegExp(`^${group}`) })).toBeVisible();
  }
  await page.goto(`${CATALOGUE}tricuspid/mechanical/starr-edwards/starr-edwards/`);
  await expect(page.getByRole('row', { name: /^32 mm/ }).getByRole('cell')).toHaveText([
    '–',
    '4.0 ± 1.0',
    '1.5 ± 0.44',
    '39 ± 14.2',
    '2.0 ± 0.68',
    '1.87 ± 0.33',
    '0.96 ± 0.18',
  ]);
});

test('SME-reviewed supplemental model clearly distinguishes study and visit, denominators, and original source', async ({
  page,
}) => {
  await page.goto(`${CATALOGUE}aortic/bioprosthetic/edwards/magna-ease-3300tfx/`);
  await expect(page.getByText('Supplemental study observations reviewed by SME', { exact: true })).toBeVisible();
  await expect(page.getByText(/Supplemental study observations, not society-endorsed normal values/)).toBeVisible();
  const year = page.getByRole('row', { name: /23 mm.*Tsui 2022: 1 year/ });
  await expect(year).toContainText('12.2 ± 5.00 (measurement n=90)');
  await expect(year).toContainText('1.6 ± 0.37 (measurement n=82)');
  await expect(page.locator('.source-chip summary').first()).toContainText('Primary study');
  await page.locator('.source-chip summary').first().click();
  await expect(page.getByRole('link', { name: /Original source/ }).first()).toBeVisible();
  await page.goto(`${CATALOGUE}aortic/transcatheter/edwards/sapien-3-ultra-resilia/`);
  await expect(page.getByRole('row', { name: /29 mm/ })).toContainText('2.32 (1.74–2.90) (group n=2)');
  await page.goto(`${CATALOGUE}aortic/bioprosthetic/abbott/epic-max/`);
  await expect(page.getByRole('row', { name: /23 mm/ })).toContainText('Model estimate: 8.9 (implants n=88)');
});
