import { expect, test } from '@playwright/test';
const root = 'adult-congenital-heart-disease/';
const cases = [
  [
    'achd-asd-papvc/',
    'us-asd-framework',
    ['Qp/Qs ≥1.5', 'PVR ≤2 WU', '≥15 mmHg', '>2 to <5', 'Eisenmenger closure harmful'],
  ],
  ['achd-coarctation/', 'coa-boundaries', ['≥20 mmHg', '≥50%', '>20', '>50', 'At equality']],
  [
    'achd-repaired-tof-conduits/',
    'tof-esc-us-boundaries',
    [
      'RVESVi ≥80',
      'RVEDVi ≥160',
      'RVESVi >80',
      'RVEDV ≥2 × LVEDV',
      'RVEF ≤46%',
      'LVEF ≤50%',
      'Exactly 80',
      'missing LVEDV',
      'RF ≥25%',
      'remains unresolved',
    ],
  ],
  [
    'achd-pulmonary-valve-and-ebstein/',
    'isolated-pr-cmr-bands',
    ['below 20%', '20–40 moderate', 'above 40', 'At 25%', 'do not apply TOF volume thresholds'],
  ],
  [
    'achd-systemic-right-ventricle/',
    'systemic-rv-role',
    [
      'Negative arm injection can miss inferior baffle leak',
      'GLS performance claim withheld',
      'Not a diagnostic criterion',
    ],
  ],
  [
    'achd-fontan/',
    'fontan-urgent-deterioration',
    [
      'urgent advanced imaging',
      'incomplete caval contrast mixing',
      'Fontan-specific protocol',
      'deterioration can occur despite preserved EF',
    ],
  ],
  [
    'achd-surveillance/',
    'us-stage-surveillance',
    ['N/A does not mean discharge', 'Stage A following complex repair', 'override stable timing', 'No patient input'],
  ],
] as const;
for (const [path, id, terms] of cases) {
  test('adult congenital source boundaries ' + id, async ({ page }) => {
    await page.goto(root + path + '#' + id);
    const section = page.locator('#' + id);
    await expect(section).toBeVisible();
    for (const term of terms) await expect(section).toContainText(term);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-27');
    await expect(section.locator('input,select')).toHaveCount(0);
  });
}
test('exact US surveillance row retains source N/A and correction context', async ({ page }) => {
  await page.goto(root + 'achd-surveillance/#us-stage-source-intervals--us-table-42');
  const section = page.locator('#us-stage-source-intervals');
  await expect(section.locator('[data-reference-row]')).toHaveCount(25);
  const selected = section.locator('[data-reference-row]:visible');
  await expect(selected).toHaveCount(1);
  await expect(selected).toContainText('Fontan');
  await expect(selected).toContainText('N/A');
  await expect(selected).toContainText('12 / 12 / 12');
  await expect(selected).toContainText('Correction');
  await page.emulateMedia({ media: 'print' });
  await expect(selected).toHaveCount(1);
});

test('method-specific searches and ambiguous abbreviations retain visible context', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('search');
  const box = search.getByRole('combobox');
  await box.fill('Children LVEDD');
  const p02 = search.locator(
    '[data-search-results] li > a:first-child[href$="/lv-dimensions-and-z-scores/#lvedd-method"]',
  );
  await expect(p02).toBeVisible();
  await p02.click();
  await expect(page.getByRole('navigation', { name: 'Choose paediatric LV measurement method' })).toBeVisible();
  await page.getByRole('link', { name: 'M-mode · Cantinotti 2014' }).click();
  await expect(page.locator('#italian-mmode-lvidd')).toContainText('Native mm');
  await page.goto('./');
  for (const [query, context] of [
    ['PVR', 'pulmonary valve replacement'],
    ['ASO', 'atrial septal occluder'],
    ['LAA', 'left atrial area'],
    ['LCA', 'left carotid artery'],
    ['RVOT', 'branch pulmonary artery'],
  ] as const) {
    await box.fill(query);
    await expect(search.locator('[data-search-status]')).toContainText(context);
  }
  await box.fill('');
  await expect(search.locator('[data-search-status]')).toHaveText('');
});
