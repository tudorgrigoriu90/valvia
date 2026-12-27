import { expect, test } from '@playwright/test';
const root = 'paediatric-echocardiography/';
const cases = [
  [
    'paediatric-kawasaki-disease/',
    'kawasaki-size-boundaries',
    ['z <2', '≥2 to <2.5', '≥2.5 to <5', '≥5 to <10', '≥10', 'exactly 8'],
  ],
  [
    'paediatric-aortopathy/',
    'aortic-age-boundary',
    ['Before age 16', '≥3.5 to <5 moderate', 'From age 16', '≥3.5 to <4 mild', 'Turner syndrome'],
  ],
  [
    'paediatric-pulmonary-hypertension/',
    'paediatric-pvri-source-boundaries',
    ['at least 3 WU·m²', 'above 3', 'Both 4 and 8', 'Missing direction', 'No clearance'],
  ],
] as const;
for (const [path, id, terms] of cases) {
  test('paediatric source boundaries ' + id, async ({ page }) => {
    await page.goto(root + path + '#' + id);
    const section = page.locator('#' + id);
    await expect(section).toBeVisible();
    for (const term of terms) await expect(section).toContainText(term);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-27');
    await expect(section.locator('input')).toHaveCount(0);
  });
}
test('exact source row selection separates Italian and Detroit annular references', async ({ page }) => {
  for (const [path, id, count, unit] of [
    ['italian-2017-valve-reference/', 'italian-2017-coefficients', 14, 'mm'],
    ['detroit-2008-reference/', 'detroit-historical-coefficients', 21, 'cm'],
  ] as const) {
    await page.goto(root + path + '#' + id);
    const section = page.locator('#' + id);
    await expect(section).toContainText(unit);
    await expect(section.locator('[data-reference-row]')).toHaveCount(count);
    await section.locator('[data-reference-row-select]').selectOption(id + '--av');
    await expect(section.locator('[data-reference-row]:visible')).toHaveCount(1);
    await expect(section.locator('[data-reference-row]:visible')).toContainText('Original source');
    await page.reload();
    await expect(section.locator('[data-reference-row]:visible')).toHaveCount(1);
    await page.emulateMedia({ media: 'print' });
    await expect(section.locator('[data-reference-row]:visible')).toHaveCount(1);
    await page.emulateMedia({ media: 'screen' });
    await section.getByRole('button', { name: 'Show all rows' }).click();
    await expect(section.locator('[data-reference-row]:visible')).toHaveCount(count);
  }
});
test('preterm LMS cohort has exact sex and scan weight strata, no clinical input', async ({ page }) => {
  await page.goto(root + 'preterm-lv-reference/#preterm-2017-lvedd');
  const section = page.locator('#preterm-2017-lvedd');
  await expect(section.locator('[data-reference-row]')).toHaveCount(34);
  await expect(section).toContainText('Scan weight');
  await expect(page.locator('article input')).toHaveCount(0);
  await expect(page.locator('#preterm-2017-lvm')).toContainText('derived mass remains held');
});

test('index lists nine distinct reference destinations with exact method context', async ({ page }) => {
  await page.goto(root);
  const index = page.getByRole('navigation', { name: 'Reference models by structure and method' });
  const links = index.getByRole('link');
  await expect(links).toHaveCount(9);
  const hrefs = await links.evaluateAll((items) => items.map((item) => item.getAttribute('href')));
  expect(new Set(hrefs).size).toBe(9);
  for (const href of hrefs) {
    if (!href) throw new Error('Missing reference link');
    const response = await page.goto(href);
    expect(response?.ok()).toBe(true);
    await expect(page.locator('#' + (href.split('#')[1] ?? 'missing'))).toBeVisible();
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await expect(page.locator('.review-status')).toHaveText('Last reviewed: 2026-12-27');
  }
});
