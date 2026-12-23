import { expect, test, type Page } from '@playwright/test';

const ROOT = 'valvular-heart-disease/aortic-valve-disease/aortic-stenosis/';
const FIGURES = [
  ['aortic-stenosis-discordant-grading', 'algorithm'],
  ['aortic-stenosis-severity-grading', 'esc-integrative-algorithm'],
  ['classical-low-flow-low-gradient-as', 'algorithm'],
  ['paradoxical-low-flow-low-gradient-as', 'algorithm'],
] as const;
const BOTH_HIGH = 'Vmax ≥4 m/s and mean PG ≥40 mmHg';
const BOTH_LOW = 'Vmax <4 m/s and mean PG <40 mmHg';
const HIGH_MEAN = 'Vmax <4 m/s and mean PG ≥40 mmHg';
const HIGH_PEAK = 'Vmax ≥4 m/s and mean PG <40 mmHg';
const select = async (page: Page, block: string, id: string, label: string) => {
  await page
    .locator(`#${block} [data-dt-path] [data-dt-node="${id}"]`)
    .getByRole('button', { name: label, exact: true })
    .click();
};

for (const [slug, block] of FIGURES) {
  test(`A01 ${slug}: agreement, mixed gradient and validity safeguards`, async ({ page }) => {
    await page.goto(`${ROOT}${slug}/#${block}`);
    const path = page.locator(`#${block} [data-dt-path]`);
    const end = path.locator('.dt-card').last();
    await expect(page.locator('.review-banner')).toHaveCount(0);

    // Vmax 3.9 m/s, mean PG 42 mmHg, AVA 1.15 cm²: never the low-gradient path.
    await select(page, block, 'high-gradient', HIGH_MEAN);
    await select(page, block, 'ava-high-mean', 'Yes');
    await select(page, block, 'errors-high-gradient', 'Yes');
    await select(page, block, 'high-flow', 'Yes');
    await expect(end).toContainText('Reassess under normal flow');
    await select(page, block, 'high-flow', 'No');
    await expect(end).toContainText('Severe AS (discordant high-gradient interpretation)');
    await expect(end).not.toContainText('Not yet clinically reviewed');
    await expect(end).toContainText('Recommendation Table 12');
    await select(page, block, 'high-flow', 'Uncertain');
    await expect(end).toContainText('No conclusion until measurements and flow are clarified');
    await select(page, block, 'errors-high-gradient', 'No');
    await expect(path.locator('[data-dt-node="high-flow"]')).toHaveCount(0);
    await expect(end).toContainText('No conclusion until measurements and flow are clarified');

    // Reverse mismatch does not infer a severe or non-severe grade; downstream path is cleared.
    await select(page, block, 'high-gradient', HIGH_PEAK);
    await expect(end).toContainText('Integrated velocity/gradient discordance review');
    await expect(path.locator('[data-dt-node="ava-high-mean"]')).toHaveCount(0);
    await expect(end).toContainText('Do not assign a grade');

    // Both high and both low are separate, source-concordant control pathways.
    await select(page, block, 'high-gradient', BOTH_HIGH);
    await select(page, block, 'ava-high-gradient', 'Yes');
    await expect(end.locator('.dt-text')).toHaveText('Severe AS');
    await select(page, block, 'high-gradient', BOTH_LOW);
    await select(page, block, 'ava-low-gradient', 'No');
    await expect(end.locator('.dt-text')).toHaveText('Non-severe AS');
    await select(page, block, 'high-gradient', 'Measurements unavailable or unreliable');
    await expect(end).toContainText('No conclusion until measurements and flow are clarified');

    // The full reference/print view comes from the same corrected graph and includes conditional stops.
    const whole = page.locator(`#${block} .fc-whole`);
    await whole.getByText('Whole algorithm, all branches').click();
    await expect(whole).toContainText(HIGH_MEAN);
    await expect(whole).toContainText(HIGH_PEAK);
    await expect(whole).toContainText('Are the measurements valid');
    await expect(whole).toContainText('Severe AS (discordant high-gradient interpretation)');
    await expect(whole).toContainText('No conclusion until measurements and flow are clarified');
    await expect(whole).not.toContainText('Not yet clinically reviewed');
    await page.emulateMedia({ media: 'print' });
    await expect(
      whole.locator('.fc-text', { hasText: 'Severe AS (discordant high-gradient interpretation)' }),
    ).toBeVisible();
  });
}

test('A10 direct stress row and symptom card display exercise contraindication without hiding it in another topic', async ({
  page,
}) => {
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/#p-aortic-mean-gradient-increase');
  const row = page.locator('#p-aortic-mean-gradient-increase');
  // Adult mode intentionally hides stress values. The safety note remains visible, and the in-page
  // category switch restores the directly linked row with its own contraindication.
  await expect(page.locator('#as-exercise-safety')).toContainText('should not undergo exercise testing');
  await page.getByRole('button', { name: 'Show Stress echo values' }).click();
  await expect(row).toBeVisible();
  await expect(page).toHaveURL(/#p-aortic-mean-gradient-increase$/);
  await expect(row.locator('[data-label="Interpretation"]')).toContainText(
    'Exercise testing is contraindicated in severe AS with definite or probable cardiac symptoms',
  );
  await expect(row.locator('[data-label="Interpretation"]')).toContainText('apparently asymptomatic');
  await page.goto(`${ROOT}asymptomatic-severe-as/#algorithm`);
  await select(
    page,
    'algorithm',
    'operation-plan',
    'No surgery planned (including catheter-only); severe AS confirmed',
  );
  const symptom = page.locator('#algorithm [data-dt-path] [data-dt-node="symptoms"]');
  await expect(symptom).toContainText('contraindicated in severe AS with definite or probable cardiac symptoms');
  await expect(symptom).toContainText('supervised');
  await expect(symptom).toContainText('low-dose dobutamine');
});

// An older or disabled browser without JS receives the same safety branches in the static graph.
test.describe('A01 static fallback', () => {
  test.use({ javaScriptEnabled: false });
  test('shows disambiguated branches and reviewed outcomes without JavaScript', async ({ page }) => {
    await page.goto(`${ROOT}classical-low-flow-low-gradient-as/#algorithm`);
    const whole = page.locator('#algorithm .fc-whole');
    await expect(whole).toHaveAttribute('open', '');
    await expect(whole.locator('.fc-label', { hasText: HIGH_MEAN })).toBeVisible();
    await expect(whole.locator('.fc-label', { hasText: HIGH_PEAK })).toBeVisible();
    await expect(
      whole.locator('.fc-text', { hasText: 'Severe AS (discordant high-gradient interpretation)' }),
    ).toBeVisible();
    await expect(whole).not.toContainText('Not yet clinically reviewed');
  });
});
