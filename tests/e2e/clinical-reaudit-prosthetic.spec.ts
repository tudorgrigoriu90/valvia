import { expect, test } from '@playwright/test';
const ROOT = 'prosthetic-valves-and-valve-interventions/';

test('B12: serial prosthesis follow-up and urgent assessment are both visible with citations', async ({ page }) => {
  await page.goto(`${ROOT}bioprosthetic-valve-dysfunction/#serial-mechanism`);
  await expect(page.locator('#routine-follow-up')).toContainText('at 1 year and annually thereafter');
  await expect(page.locator('#routine-follow-up')).toContainText('not a blanket schedule for all mechanical valves');
  await expect(page.locator('#thrombosis-red-flags')).toContainText(
    'an embolic event with only a small gradient change still requires investigation',
  );
  await expect(page.locator('#serial-mitral')).toContainText('EHJ Table 12');
  await expect(page.locator('#serial-mitral')).toContainText('Severe: DVI increase ≥0.8 or ≥40% to ≥2.7');
  for (const valve of ['aortic', 'mitral']) {
    await page.goto(`${ROOT}prosthetic-${valve}-valve/prosthetic-${valve}-valve-obstruction-grading/#interpretation`);
    await expect(page.locator('#urgent-thrombosis-assessment')).toContainText(
      'even if the absolute gradient or change is small',
    );
    await expect(page.locator('#urgent-thrombosis-assessment')).toContainText('Cinefluoroscopy');
  }
});

test('B13: reliability of matched TAVI measurement and local velocity is required before grading', async ({ page }) => {
  await page.goto(`${ROOT}prosthetic-aortic-valve/prosthetic-aortic-valve-obstruction-grading/#algorithm`);
  const section = page.locator('#algorithm');
  const path = section.locator('[data-dt-path]');
  const button = (label: string) => path.getByRole('button', { name: label, exact: true });
  const result = () => path.locator('[data-dt-state="end"]');
  await expect(path).toContainText('matched diameter/PW sample');
  await button('No, mismatched sampling or isolated velocity unexplained').click();
  await expect(result()).toContainText('Remeasure and assess mechanism before grading');
  await expect(result()).toContainText('mixed outer stent diameter and in-stent VTI');
  await button('Yes, acquisition and context assessed').click();
  await button('Late peak: AT >100 ms, AT/ET >0.37').click();
  await button('<0.25').click();
  await expect(result()).toContainText('Stenosis');
  await button('Uncertain or incomplete assessment').click();
  await expect(result()).toContainText('no stenosis grade');
  await expect(button('<0.25')).toHaveCount(0);
  await expect(page.locator('#tavi-sampling-pair')).toContainText('outer-to-outer');
  await expect(page.locator('#small-bileaflet-pressure-recovery')).toContainText(
    'Do not diagnose obstruction from isolated high velocity',
  );
  await section.getByText('Whole algorithm, all branches').click();
  await expect(section.locator('details.fc-whole')).toContainText('Remeasure and assess mechanism before grading');
});

for (const valve of ['aortic', 'mitral']) {
  test(`B14: ${valve} physiology and suspected PVL stop before grading, including change of earlier answer`, async ({
    page,
  }) => {
    await page.goto(
      `${ROOT}prosthetic-${valve}-valve/prosthetic-${valve}-valve-regurgitation-grading/#severity-grading`,
    );
    await expect(page.locator('#severity-grading')).toContainText('pathological');
    await expect(page.locator('#pvl-haemolysis')).toContainText('haptoglobin');
    const path = page.locator('#integration-algorithm [data-dt-path]');
    const button = (label: string) => path.getByRole('button', { name: label, exact: true });
    const result = path.locator('[data-dt-state="end"]');
    await button('Expected physiological jets only, normal valve motion and no other abnormality').click();
    await expect(result).toContainText('no pathological grade');
    await button('Yes, adequate and no unresolved discordance').click();
    await button('Yes, mild').click();
    await button('≥4 criteria, adequate and concordant: definitely mild').click();
    await expect(result).toContainText(valve === 'aortic' ? 'Mild AR' : 'Mild MR');
    await button('Suspected paravalvular leak with haemolysis').click();
    await expect(result).toContainText('Systematic TOE and specialist assessment for suspected PVL');
    await expect(result).toContainText('transfusion requirement');
    await expect(button('Yes, mild')).toHaveCount(0);
    const whole = page.locator('#integration-algorithm details.fc-whole');
    await whole.getByText('Whole algorithm, all branches').click();
    await page.emulateMedia({ media: 'print' });
    await expect(whole).toContainText('Expected physiological mechanical jets — no pathological grade');
    await expect(whole).toContainText('Systematic TOE and specialist assessment for suspected PVL');
  });
}
