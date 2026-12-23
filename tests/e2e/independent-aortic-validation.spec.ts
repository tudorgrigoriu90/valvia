import { expect, test, type Page } from '@playwright/test';

const asRoot = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/';
const cases = [
  ['aortic-stenosis-discordant-grading', 'algorithm'],
  ['aortic-stenosis-severity-grading', 'esc-integrative-algorithm'],
  ['classical-low-flow-low-gradient-as', 'algorithm'],
  ['paradoxical-low-flow-low-gradient-as', 'algorithm'],
] as const;
const path = (page: Page, block: string) => page.locator(`#${block} [data-dt-path]`);
const select = async (page: Page, block: string, node: string, name: string | RegExp) => {
  await path(page, block).locator(`[data-dt-node="${node}"]`).getByRole('button', { name, exact: true }).click();
};
const lowGradient = async (page: Page, block: string) => {
  await select(page, block, 'high-gradient', 'Vmax <4 m/s and mean PG <40 mmHg');
  await select(page, block, 'ava-low-gradient', 'Yes');
  await select(page, block, 'errors-low-gradient', 'Yes');
};
const end = (page: Page, block: string) => path(page, block).locator('.dt-card').last();

for (const [slug, block] of cases) {
  test(`V02/V05 ${slug}: DSE/CT discordance and EF-dependent normal flow`, async ({ page }) => {
    await page.goto(`${asRoot}${slug}/#${block}`);
    await expect(page.locator('.review-banner')).toHaveCount(0);
    await lowGradient(page, block);

    // Low-gradient AS with SVi 29, EF 35%, DSE peak AVA 1.15, SV +30%, CT 2400 AU (man).
    await expect(path(page, block).locator('[data-dt-node="low-flow"]')).toContainText('exactly 35 mL/m²');
    await select(page, block, 'low-flow', 'Yes, SVi ≤35 mL/m²');
    await select(page, block, 'lvef', 'No, LVEF <50%');
    await expect(path(page, block).locator('[data-dt-node="dse-result"]')).toContainText('stress AVA');
    await select(page, block, 'dse-result', /^Adequate DSE supports pseudo-severe AS/);
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'ct-after-pseudo-dse');
    await select(page, block, 'ct-after-pseudo-dse', 'High: >1200 AU (female) or >2000 AU (male)');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'dse-ct-discordance');
    await expect(end(page, block)).toContainText('Do not assign a grade');
    await expect(end(page, block)).toContainText('ejection time');
    await expect(end(page, block)).toContainText('fibrotic');

    // Changing DSE must clear CT and the former interpretation; concordant tests support severe AS.
    await select(page, block, 'dse-result', /^Adequate DSE supports severe AS/);
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'ct-after-severe-dse');
    await select(
      page,
      block,
      'ct-after-severe-dse',
      'High: >1200 AU (female) or >2000 AU (male); no other opposing findings',
    );
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'severe-supported');
    await select(page, block, 'ct-after-severe-dse', 'Low: <800 AU (female) or <1600 AU (male)');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'dse-ct-discordance');
    await select(page, block, 'ct-after-severe-dse', 'Unavailable or not performed; no other opposing findings');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'severe-dse-only');

    // Non-diagnostic DSE with low CT and a potentially fibrotic valve cannot exclude severe disease.
    await select(page, block, 'dse-result', 'Non-diagnostic or technically limited DSE');
    await select(page, block, 'ct-without-dse-conclusion', 'Low: <800 AU (female) or <1600 AU (male)');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'integrated');
    await expect(end(page, block)).toContainText('fibrotic');

    // With SVi 38 and EF 35% the preserved-EF category must not be offered; EF 55% is the control.
    await select(page, block, 'low-flow', 'No, SVi >35 mL/m²');
    await expect(path(page, block).locator('[data-dt-node="dse-result"]')).toHaveCount(0);
    await select(page, block, 'normal-flow-ef', 'No, LVEF <50%');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'normal-flow-unresolved');
    await select(page, block, 'normal-flow-ef', 'LVEF uncertain or unavailable');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'normal-flow-unresolved');
    await select(page, block, 'normal-flow-ef', 'Yes, LVEF ≥50%');
    await select(page, block, 'normal-flow-review', 'Yes — no unexplained opposing evidence');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'normal-flow-low-gradient');
    await select(page, block, 'normal-flow-review', 'Opposing evidence or uncertainty remains');
    await expect(end(page, block)).toHaveAttribute('data-dt-node', 'integrated');

    // All branches, including direct-print reference, expose both the V02/V05 safeguards.
    const whole = page.locator(`#${block} .fc-whole`);
    await whole.getByText('Whole algorithm, all branches').click();
    await expect(whole).toContainText('Discordant CT and haemodynamic evidence — integrated assessment required');
    await expect(whole).toContainText('EF reduced or unknown despite SVi >35 mL/m²');
    await page.emulateMedia({ media: 'print' });
    await expect(whole).toBeVisible();
  });
}

test('V02 standalone DSE: opposing CT evidence is not discarded at the direct entry', async ({ page }) => {
  const block = 'lflg-algorithm';
  await page.goto(`stress-echocardiography/low-flow-as-dobutamine-stress/#${block}`);
  await select(page, block, 'flow-reserve', '≥20%: LV flow reserve');
  await select(page, block, 'reserve-result', 'MPG <40 mmHg and AVA >1.0 cm²');
  await select(page, block, 'ct-after-pseudo-severe', 'High CT score: >1200 AU (female) or >2000 AU (male)');
  await expect(end(page, block)).toHaveAttribute('data-dt-node', 'ct-dse-discordance');
  await select(page, block, 'ct-after-pseudo-severe', 'CT unavailable or not performed; no other opposing findings');
  await expect(end(page, block)).toContainText('DSE supports pseudo-severe AS');
});

test('V15 direct IMH link: PAU recognition and CTA-first urgent assessment remain visible', async ({ page }) => {
  await page.goto('aortic-disease/acute-aortic-syndromes/#imh');
  await expect(page.locator('#pau')).toContainText('internal elastic lamina');
  await expect(page.locator('#pau')).toContainText('ulcer-like projection');
  await expect(page.locator('#pau-urgent-imaging')).toContainText('negative or limited TTE does not exclude PAU');
  await expect(page.locator('#pau-urgent-imaging')).toContainText('CTA is the first-line');
  await expect(page.locator('#pau-urgent-imaging')).toContainText('miss small ulcers');
  await expect(page.locator('#tee-limitations')).toContainText('Persistent suspicion');
});

test('V30 direct AR integration link: stress tachycardia does not justify a severity downgrade', async ({ page }) => {
  await page.goto(
    'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-severity-grading/#integration',
  );
  const caution = page.locator('#ar-stress-limitations');
  await expect(caution).toContainText('neither exercise nor dobutamine stress echo should be used to regrade');
  await expect(caution).toContainText('shortens diastole');
  await expect(caution).toContainText('not evidence for downgrading');
  await expect(caution).toContainText('CMR');
  await expect(caution).toContainText('apparently asymptomatic');
});
