import { expect, test, type Locator, type Page } from '@playwright/test';

const IE = 'valvular-heart-disease/infective-endocarditis/';
const DD = 'diastolic-function-and-filling-pressures/';
const tree = (page: Page) => page.locator('#hfpef-algorithm [data-decision-tree]');
const last = (algorithm: Locator) => algorithm.locator('[data-dt-path] > .dt-card').last();
const answer = async (algorithm: Locator, name: string | RegExp) => {
  await last(algorithm).getByRole('button', { name, exact: true }).click();
};

test('B07: isolated cerebral microbleeds are not a third minor and do not postpone independently indicated surgery', async ({
  page,
}) => {
  await page.goto(IE + 'endocarditis-diagnostic-criteria/#minor-criteria');
  await expect(page.locator('#minor-criteria')).toContainText(
    'isolated cerebral microbleeds detected on MRI do not count as a minor criterion',
  );
  await expect(page.locator('#minor-criteria')).toContainText('neuroradiological clarification');
  await expect(page.locator('#ie-classification')).toContainText(
    'one major and two qualifying minor criteria plus isolated cerebral microbleeds remain possible IE',
  );
  await page.goto(IE + 'endocarditis-surgical-thresholds/#timing');
  const ie = page.locator('#timing [data-parallel-tree]');
  const microbleeds = ie.getByRole('radio', { name: 'Isolated cerebral microbleeds (MRI)' });
  const overt = ie.getByRole('radio', { name: 'Intracranial haemorrhage' });
  await ie.getByRole('checkbox', { name: 'Heart failure or poor haemodynamic tolerance' }).check();
  await ie.getByRole('button', { name: 'Continue' }).click();
  const emergency = ie.locator('[data-parallel-panel="shock"] [data-dt-path]');
  await emergency.getByRole('button', { name: 'Yes', exact: true }).click();
  const result = ie.locator('[data-parallel-results] > li').first();
  await microbleeds.check();
  await expect(result).toContainText('Emergency surgery indication');
  await expect(result).toContainText('By themselves they should not postpone surgery when independently indicated');
  await expect(emergency.locator('[data-dt-node="emergency-surgery"]')).toContainText('should not postpone surgery');
  await expect(result).not.toContainText('No fixed deadline');
  await overt.check();
  await expect(result).toContainText('Emergency surgery indication');
  await expect(result).toContainText('No fixed deadline');
  await expect(result).not.toContainText('By themselves they should not postpone');
  await ie.getByRole('radio', { name: 'Unknown or assessment pending' }).check();
  await expect(result).toContainText('neuroradiological clarification');
  await expect(result).toContainText('Emergency surgery indication');
});

test('B08: source boundary stays unresolved and an inadequately measured test cannot be chosen as normal', async ({
  page,
}) => {
  await page.goto(DD + 'diastolic-stress-echocardiography/#abnormal-test');
  await page.getByRole('button', { name: 'Show Stress echo values' }).click();
  await expect(page.locator('#abnormal-test')).toContainText('3.20 m/s the source is internally inconsistent');
  await expect(page.locator('#acquisition-and-boundary')).toContainText(
    '3.19 m/s does not satisfy the definite-positive pair',
  );
  await expect(page.locator('#acquisition-and-boundary')).toContainText('3.20 m/s is a source-boundary result');
  await expect(page.locator('#acquisition-and-boundary')).toContainText('3.21 m/s satisfies both source versions');
  await expect(page.locator('#acquisition-and-boundary')).toContainText('1–2 minutes');
  await page.goto(DD + 'hfpef-diagnosis/#hfpef-algorithm');
  // Category filters persist; switch back to Adults when necessary.
  await page.getByRole('group', { name: 'Category' }).getByRole('button', { name: 'Adults', exact: true }).click();
  const algorithm = tree(page);
  for (const label of [
    'Adult outpatient or non-operative acute hospital assessment',
    'Yes',
    'Yes',
    'Assessment complete and no alternative diagnosis explains the findings',
    'Sinus rhythm — Figure 3 applicable',
    'Dyspnoea with LAP normal by rest echo',
  ])
    await answer(algorithm, label);
  const exercise = algorithm.locator('[data-dt-path] [data-dt-node="exercise"]');
  await expect(exercise).toContainText('Fused waves, unreliable or unavailable TR velocity');
  await expect(exercise).toContainText('at exactly 3.20 m/s');
  await answer(algorithm, /Reliable definite-positive exercise echo/);
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'hfpef');
  await exercise.getByRole('button', { name: /Source boundary: TRV exactly 3.20/ }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'rhc');
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="hfpef"]')).toHaveCount(0);
  await answer(algorithm, 'Not performed, inadequate or unresolved');
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'no-result');
  await exercise.getByRole('button', { name: 'Exercise echo inconclusive', exact: true }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'rhc');
  await expect(algorithm.locator('[data-dt-path] [data-dt-node="no-result"]')).toHaveCount(0);
  await exercise.getByRole('button', { name: /Reliable normal exercise echo/ }).click();
  await expect(last(algorithm)).toHaveAttribute('data-dt-node', 'non-cardiac');
  await expect(last(algorithm)).toContainText('invasive assessment with exercise');
});

test('B09: direct adequacy section explains acquisition delay and the example retains treadmill and bicycle context', async ({
  page,
}) => {
  await page.goto('stress-echocardiography/ischaemia-and-viability-criteria/#adequacy');
  const switcher = page.getByRole('button', { name: 'Show Stress echo values' });
  if (await switcher.isVisible()) await switcher.click();
  await expect(page.locator('#adequacy')).toContainText('Workload alone does not establish diagnostic-quality images');
  const note = page.locator('#treadmill-acquisition');
  await expect(note).toBeVisible();
  await expect(note).toContainText('1–2 minutes');
  await expect(note).toContainText('60 seconds');
  await expect(note).toContainText('four minutes');
  await expect(note).toContainText('reduced sensitivity');
  await expect(note).toContainText('not a new binary invalidity threshold');
  await expect(note).toContainText('Peak or incremental bicycle imaging is a different acquisition protocol');
});

test.describe('static print path', () => {
  test.use({ javaScriptEnabled: false });
  test('B07 and B08 safeguards remain in the whole figure without script execution', async ({ page }) => {
    await page.goto(IE + 'endocarditis-surgical-thresholds/#timing');
    const ie = page.locator('#timing .fc-whole');
    await expect(ie).toContainText('Isolated cerebral microbleeds (MRI)');
    await expect(ie).toContainText('By themselves they should not postpone surgery when independently indicated');
    await expect(ie).toContainText('No fixed deadline');
    await page.emulateMedia({ media: 'print' });
    await expect(ie.getByText('Isolated cerebral microbleeds (MRI):', { exact: true })).toBeVisible();
    await page.goto(DD + 'hfpef-diagnosis/#hfpef-algorithm');
    const hfpef = page.locator('#hfpef-algorithm .fc-whole');
    await expect(hfpef).toContainText('Source boundary: TRV exactly 3.20 m/s');
    await expect(hfpef).toContainText('Fused waves, unreliable or unavailable TR velocity');
    await expect(hfpef).toContainText('Reliable normal exercise echo');
  });
});
