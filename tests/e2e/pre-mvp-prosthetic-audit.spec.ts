import { expect, test } from '@playwright/test';

const ROOT = 'prosthetic-valves-and-valve-interventions/';

for (const [valve, reg] of [
  ['aortic', 'AR'],
  ['mitral', 'MR'],
] as const) {
  const url = `${ROOT}prosthetic-${valve}-valve/prosthetic-${valve}-valve-regurgitation-grading/#integration-algorithm`;

  test(`A11: prosthetic ${reg} requires adequate imaging before counting, with reversible direct grades`, async ({
    page,
  }) => {
    await page.goto(url);
    const section = page.locator('#integration-algorithm');
    const path = section.locator('[data-dt-path]');
    const button = (label: string | RegExp) => path.getByRole('button', { name: label, exact: true });
    const result = () => path.locator('[data-dt-state="end"]');
    const adequate = 'Yes, adequate and no unresolved discordance';
    const incomplete = 'Uncertain or incomplete assessment';

    await expect(page.locator('.review-banner')).toHaveCount(0);
    await expect(path).toContainText('without unresolved internal or clinical discordance');
    await expect(button('Yes, mild')).toHaveCount(0);

    await button(incomplete).click();
    await expect(result()).toContainText(`Indeterminate ${reg}`);
    await expect(result()).toContainText('TEE');
    await expect(result()).toContainText('CMR');

    for (const severity of ['mild', 'severe']) {
      await button(adequate).click();
      await button(`Yes, ${severity}`).click();
      await button('Poor quality, low confidence or discordant findings').click();
      await expect(result()).toContainText(`Indeterminate ${reg}`);

      await button('0–1 criteria or insufficient data to establish a count').click();
      await expect(result()).toContainText(`Indeterminate ${reg}`);

      await button(`≥4 criteria, adequate and concordant: definitely ${severity}`).click();
      await expect(result()).toContainText(`${severity === 'mild' ? 'Mild' : 'Severe'} ${reg}`);
      await expect(result()).toContainText('no unresolved disagreement');
      await button('No, technical inadequacy or discordant findings').click();
      await expect(result()).toContainText(`Indeterminate ${reg}`);
      await expect(path.locator('.dt-card')).toHaveCount(2);
    }

    // Same literal safety context in the whole figure and the direct-link static output.
    await section.getByText('Whole algorithm, all branches').click();
    const whole = section.locator('details.fc-whole');
    await expect(whole).toContainText('Valvia safety gate');
    await expect(whole).toContainText('0–1 criteria or insufficient data to establish a count');
    await expect(whole).toContainText('no unresolved disagreement');
    await expect(whole).toContainText(`Indeterminate ${reg}`);
    await page.emulateMedia({ media: 'print' });
    await expect(whole.locator('.fc-decision').first()).toBeVisible();
  });
}

test('A14: postimplant ViV/ViR criterion is distinct and never excludes dysfunction at lower gradients', async ({
  page,
}) => {
  await page.goto(`${ROOT}prosthetic-tricuspid-and-pulmonary-valves/#tricuspid-stenosis-bioprosthetic`);
  const bioprosthetic = page.locator('#tricuspid-stenosis-bioprosthetic');
  const postimplant = page.locator('#tricuspid-stenosis-viv-vir');
  await expect(bioprosthetic).toContainText('≥ 9 mmHg');
  await expect(bioprosthetic).toContainText('do not apply this isolated threshold');
  await expect(postimplant).toContainText('> 10 mmHg');
  await expect(postimplant).toContainText('9.5 nor exactly 10 mmHg');
  await expect(postimplant).toContainText('11 mmHg');
  await expect(postimplant).toContainText('does not exclude dysfunction');
  await expect(postimplant).toContainText('postimplant baseline');
});

test('A21: prosthetic mitral Table 11 visibly discloses both overlaps and the gradient gap', async ({ page }) => {
  await page.goto(`${ROOT}prosthetic-mitral-valve/prosthetic-mitral-valve-obstruction-grading/#stenosis-grading`);
  const tableSection = page.locator('#stenosis-grading');
  await expect(tableSection).toContainText('overlap at exactly 2.5 m/s');
  await expect(tableSection).toContainText('overlap at exactly 2.0 cm²');
  await expect(tableSection).toContainText('gap between 5 and 6 mmHg');
  const note = page.locator('#stenosis-source-boundaries');
  await expect(note).toContainText('5.5 mmHg');
  await expect(note).toContainText('not a basis for a unique grade');
  await expect(note).toContainText('Keep the measured precision');
});

test.describe('A11 no-JavaScript version', () => {
  test.use({ javaScriptEnabled: false });
  test('both replacement valve diagrams show the safety gate and conditional outcomes statically', async ({ page }) => {
    for (const [valve, reg] of [
      ['aortic', 'AR'],
      ['mitral', 'MR'],
    ] as const) {
      await page.goto(
        `${ROOT}prosthetic-${valve}-valve/prosthetic-${valve}-valve-regurgitation-grading/#integration-algorithm`,
      );
      const whole = page.locator('#integration-algorithm details.fc-whole');
      await expect(whole.locator('.fc-decision').first()).toBeVisible();
      await expect(whole.locator('.fc-decision').first()).toContainText(
        'without unresolved internal or clinical discordance',
      );
      await expect(whole).toContainText('0–1 criteria or insufficient data to establish a count');
      await expect(whole).toContainText(`Indeterminate ${reg}`);
      await expect(whole).toContainText('no unresolved disagreement');
    }
  });
});
