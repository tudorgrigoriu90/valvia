import { expect, test, type Page } from '@playwright/test';

const CHD = 'congenital-heart-disease-paediatric-and-adult/';
const PH = 'pulmonary-hypertension-and-right-heart/';
const V = 'valvular-heart-disease/';
const C = 'chamber-size-and-function/';
const PR = V + 'pulmonary-valve-disease/pulmonary-regurgitation-grading/';
const AS = CHD + 'atrial-septal-defect/';

const tree = (page: Page) => page.locator('#algorithm [data-decision-tree]');
const last = (page: Page) => tree(page).locator('[data-dt-path] > .dt-card').last();
const answer = async (page: Page, name: string) => last(page).getByRole('button', { name, exact: true }).click();

test('V03 adult ASD direct fragment prioritises exercise reversal and LV tolerance before PVR, hidden in Children', async ({
  page,
}) => {
  await page.goto(AS + '#asd-operability');
  const section = page.locator('#asd-operability');
  await expect(section).toContainText('shunt closure is not indicated');
  await expect(section).toContainText('temporary balloon occlusion');
  await expect(section).toContainText('Exactly 5 WU');
  const items = section.locator('li');
  await expect(items.first()).toContainText('Eisenmenger');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(section.locator('[data-age-notice]')).toBeVisible();
  await expect(items.first()).toBeHidden();
  await section.getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(items.first()).toBeVisible();
});

test('V16 direct PH link: 2.85 m/s has no grade, no rounding, still urgent assessment', async ({ page }) => {
  await page.goto(PH + 'echo-probability-of-ph/#algorithm');
  await answer(page, '>2.8 and <2.9 (unrounded)');
  await expect(tree(page).locator('[data-dt-node="precision-review"]')).toContainText('Retain the raw measurement');
  await answer(page, 'No, assessed and absent');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'probability-unresolved-stop');
  await expect(
    tree(page)
      .locator('[data-dt-path]')
      .locator('[data-dt-node="low"], [data-dt-node="intermediate"], [data-dt-node="high"]'),
  ).toHaveCount(0);
  await tree(page).getByRole('button', { name: 'Start again' }).click();
  await answer(page, 'Warning signs present — immediate assessment');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'urgent-assessment');
  await tree(page).getByRole('button', { name: 'Start again' }).click();
  await answer(page, '≤2.8 or not measurable');
  await answer(page, 'Not established');
  await answer(page, 'Yes, any warning sign');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'urgent-assessment');
});

test('V17 IVC direct fragment provides integrated evidence and ventilation limitations', async ({ page }) => {
  await page.goto(C + 'inferior-vena-cava-and-ra-pressure-estimation/#rap-from-ivc');
  await expect(page.locator('#rap-from-ivc')).toContainText('23 mm with 60% collapse');
  await expect(page.locator('#rap-from-ivc')).toContainText('tricuspid E/e′ >6');
  await expect(page.locator('#ivc-special')).toContainText('measure RAP invasively');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('V20 native TR cites the 3D VCA difference and distinct PISA velocities; RHC for intervention', async ({
  page,
}) => {
  await page.goto(V + 'tricuspid-valve-disease/tr-severity-grading/#semiquantitative-grading');
  await expect(page.locator('#semiquantitative-grading')).toContainText('0.60 cm² (60 mm²)');
  await expect(page.locator('#semiquantitative-grading')).toContainText('28 cm/s');
  await expect(page.locator('#esc-severe-criteria')).toContainText('75 mm²');
  await page.goto(V + 'tricuspid-valve-disease/transcatheter-tricuspid-therapy-feasibility/#indication');
  await expect(page.locator('#indication')).toContainText('right heart catheterisation is recommended');
});

test('V21 direct native PR flowchart blocks prostheses and indeterminate restrictive-RV findings', async ({ page }) => {
  await page.goto(PR + '#algorithm');
  await answer(page, 'Prosthetic valve');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'prosthetic-context');
  await tree(page).getByRole('button', { name: 'Start again' }).click();
  await answer(page, 'Repaired RVOT or uncertain valve/anatomy');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'congenital-context');
  await tree(page).getByRole('button', { name: 'Start again' }).click();
  await answer(page, 'Yes, native valve and appropriate anatomy');
  await expect(last(page)).toContainText('not count them as independent evidence');
  await answer(page, 'Short PHT or early termination with uncertain corroboration');
  await expect(last(page)).toHaveAttribute('data-dt-node', 'indeterminate');
  await expect(page.locator('#prosthetic-pr-context')).toContainText('38%');
});

test('V22 reviewed RV dimensions become draft after adding standards comparison', async ({ page }) => {
  await page.goto(C + 'right-ventricle/rv-dimensions/#rv-standard-comparison');
  await expect(page.locator('#rv-standard-comparison')).toContainText('41 mm (4.1 cm)');
  await expect(page.locator('#rv-standard-comparison')).toContainText('not interval dilatation');
  await expect(page.locator('.review-status')).toContainText('not yet clinically reviewed');
});

test('V27/V28 congenital landing pages protect contextual haemodynamics', async ({ page }) => {
  await page.goto(CHD + 'eisenmenger-and-chd-associated-pah/');
  await expect(page.locator('#adult-chd-assessment')).toContainText('avoid thermodilution');
  await expect(page.locator('#eisenmenger-closure')).toContainText('contraindicated');
  await page.goto(CHD + 'pulmonary-valve-rvot-lesions/');
  await expect(page.locator('#rvot-grading-context')).toContainText('does not establish mild obstruction');
  await page.goto(V + 'pulmonary-valve-disease/pulmonary-stenosis-grading/#severity-grading');
  await expect(page.locator('#severity-grading')).toContainText(
    'normal RV systolic function and normal transvalvular flow',
  );
  await expect(page.locator('#grading-scope')).toContainText('Vmax 3.5 m/s fits the moderate band');
});
