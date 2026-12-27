import { expect, test } from '@playwright/test';
const root = 'congenital-heart-disease-paediatric-and-adult/';
const cases = [
  [
    'congenital-left-heart-obstruction/',
    'isolated-infant-as-source',
    ['≥40 severe', 'age <3 months', '1–2 week', 'Critical AS/low output', 'text >10%', 'adult absolute diameter'],
  ],
  [
    'congenital-pulmonary-obstruction/',
    'paediatric-isolated-ps-boundaries',
    ['3–4', 'Exact 3 and 4', 'chart endpoints overlap', 'Critical low-output neonate'],
  ],
  [
    'coarctation-of-the-aorta/',
    'isolated-repaired-paediatric-coa',
    ['≥20 mmHg', '>20', 'At equality', 'invasive peak-to-peak'],
  ],
  ['atrioventricular-septal-defect/', 'av-junction', ['≤0.40', '≥0.60', 'not a repair decision']],
] as const;
for (const [path, id, terms] of cases) {
  test('congenital source context ' + id, async ({ page }) => {
    await page.goto(root + path + '#' + id);
    const section = page.locator('#' + id);
    await expect(section).toBeVisible();
    for (const term of terms) await expect(section).toContainText(term);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-27');
    await expect(section.locator('input,select')).toHaveCount(0);
    await page.emulateMedia({ media: 'print' });
    for (const term of terms) await expect(section).toContainText(term);
  });
}
