import { expect, test } from '@playwright/test';

const ROOT = 'prosthetic-valves-and-valve-interventions/';
const CATALOGUE = `${ROOT}prosthetic-valve-reference-values/`;

test('V23: all six Mayr EOA discharge observations carry correct group counts, distinct from other visits', async ({
  page,
}) => {
  await page.goto(`${CATALOGUE}aortic/bioprosthetic/edwards/magna-ease-3300tfx/`);
  await expect(page.getByText('Supplemental study observations reviewed by SME', { exact: true })).toBeVisible();
  await expect(page.getByText(/Participant-level overlap is unknown/)).toBeVisible();
  for (const [size, value, n] of [
    [19, '1.08 ± 0.04', 2],
    [21, '1.37 ± 0.38', 6],
    [23, '1.76 ± 0.32', 17],
    [25, '1.81 ± 0.40', 27],
    [27, '2.11 ± 0.51', 4],
    [29, 'Single observation: 2.15', 1],
  ] as const) {
    const row = page.getByRole('row', { name: new RegExp(`^${String(size)} mm.*Mayr 2021: Discharge`) });
    await expect(row).toContainText(`${value} (group n=${String(n)})`);
    await expect(row.getByText(/measurement n=/)).toHaveCount(0);
  }
  await expect(page.getByRole('row', { name: /23 mm.*Tsui 2022: 1 year/ })).toContainText(
    '1.6 ± 0.37 (measurement n=82)',
  );
});

test('V24: S3UR at discharge, and Epic Max raw sample mean distinguished from model estimates', async ({ page }) => {
  await page.goto(`${CATALOGUE}aortic/transcatheter/edwards/sapien-3-ultra-resilia/`);
  await expect(page.getByRole('columnheader', { name: /Dimensionless index \(source\)/ })).toBeVisible();
  await expect(page.getByRole('row', { name: /29 mm.*Post-TAVR at discharge/ })).toContainText(
    '2.32 (1.74–2.90) (group n=2)',
  );
  await expect(page.getByRole('list', { name: 'Notes' })).toContainText(
    'peak-velocity versus VTI method not specified',
  );
  await page.goto(`${CATALOGUE}aortic/bioprosthetic/abbott/epic-max/`);
  await expect(page.getByRole('row', { name: /19 mm/ })).toContainText('Sample mean: 13.3 (implants n=5)');
  await expect(page.getByRole('row', { name: /19 mm/ })).not.toContainText('Model estimate');
  await expect(page.getByRole('row', { name: /23 mm/ })).toContainText('Model estimate: 8.9 (implants n=88)');
  await expect(page.getByRole('list', { name: 'Notes' })).toContainText('189 patients contributed 393 echo recordings');
});

for (const [model, fragment, example] of [
  ['bioprosthetic-valves', 'pulmonary-stenosis-bioprosthesis', 'meet neither Table 15 quantitative flag'],
  ['homograft', 'pulmonary-stenosis-homograft', 'meet both Table 15 homograft'],
] as const) {
  test(`V25: ${model} distinguishes appendix values and obstruction criteria in both directions`, async ({ page }) => {
    await page.goto(`${CATALOGUE}pulmonary/bioprosthetic/other/${model}/`);
    await expect(
      page.getByText(/reference observations are not the criteria for diagnosing obstruction/),
    ).toContainText(example);
    await page.getByRole('link', { name: /Integrated prosthetic pulmonary obstruction assessment/ }).click();
    await expect(page).toHaveURL(new RegExp(`#${fragment}$`));
    const section = page.locator(`#${fragment}`);
    await expect(section).toContainText('2.7 m/s and mean gradient 17 mmHg');
    await section.getByRole('link', { name: /Integrated anatomical and serial assessment/ }).click();
    const assessment = page.locator('#pulmonary-stenosis-assessment');
    await expect(assessment).toContainText('DVI');
    await expect(assessment).toContainText('PW Doppler');
    await expect(assessment).toContainText('RV enlargement');
    await section.getByRole('link', { name: /Appendix A7 catalogue reference/ }).click();
    await expect(page).toHaveURL(new RegExp(`/${model}/$`));
  });
}

test('V21 companion: prosthetic PR direct link keeps CMR schemes distinct from native PR', async ({ page }) => {
  await page.goto(`${ROOT}prosthetic-tricuspid-and-pulmonary-valves/#pulmonary-regurgitation`);
  const section = page.locator('#pulmonary-regurgitation');
  await expect(section).toContainText('synthetic RF of 38% falls in the severe band');
  await expect(section).toContainText('alternate >40% definition does not establish severe PR');
  await expect(section).toContainText('20–40% band is moderate');
  await section.getByRole('link', { name: /native PR grading/ }).click();
  await expect(page).toHaveURL(/pulmonary-regurgitation-grading\/$/);
});
