import { expect, test } from '@playwright/test';

const V = 'valvular-heart-disease/';
const MR = V + 'mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const AR = V + 'aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';
const AS = V + 'aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';
const IE = V + 'infective-endocarditis/endocarditis-surgical-thresholds/';
const TOF = 'congenital-heart-disease-paediatric-and-adult/repaired-tetralogy-of-fallot/';
const ONC = 'cardio-oncology/ctrcd-definitions/';
test('C01 saved Children deep links hide adult algorithms, static paths, print and keyboard access', async ({
  page,
}) => {
  await page.goto('./');
  // The standalone adult-only Atlas card needs the same synchronous population bootstrap
  // as age-scoped reference pages. Without an Atlas, the old Home optimization still applies.
  const atlas = page.locator('[data-atlas-home]');
  const hasAtlas = (await atlas.count()) > 0;
  await expect(page.locator('script[src$="population-init.js"]')).toHaveCount(hasAtlas ? 1 : 0);
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  if (hasAtlas) {
    await expect(atlas).toBeHidden();
    await page.reload();
    await expect(atlas).toBeHidden();
  }
  for (const url of [MR, AR, AS]) {
    await page.goto(url + '#algorithm');
    const section = page.locator('#algorithm');
    await expect(page.locator('script[src$="population-init.js"]')).toHaveCount(1);
    await expect(section.locator('[data-age-notice]')).toBeVisible();
    await expect(section.locator('figure')).toBeHidden();
    await expect(section.getByRole('button', { name: 'Switch to Adults' })).toBeVisible();
    await expect(section.getByRole('figure')).toHaveCount(0);
    await expect(section.getByRole('button', { name: 'Start again' })).toHaveCount(0);
    await page.emulateMedia({ media: 'print' });
    await expect(section.locator('figure')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    // The local switch is usable with the keyboard; test then restore Children for the next URL.
    const choice = section.getByRole('button', { name: 'Switch to Adults' });
    await choice.focus();
    await page.keyboard.press('Enter');
    await expect(section.locator('figure')).toBeVisible();
    await expect(section.locator('h2')).toBeFocused();
    await page.getByRole('button', { name: 'Children', exact: true }).click();
  }
});
test('C01 Adults → result → Children → TEE/stress → Adults clears answers and keeps age independent', async ({
  page,
}) => {
  await page.goto(MR + '#algorithm');
  const section = page.locator('#algorithm');
  const tree = section.locator('[data-decision-tree]');
  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  await expect(tree.locator('[data-dt-path] [data-dt-kind="outcome"]')).toContainText('Class I');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  for (const modality of ['TEE', 'Stress echo']) {
    await page.getByRole('button', { name: modality, exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-age-group', 'paediatric');
    await expect(section.locator('figure')).toBeHidden();
    await page.reload();
    await expect(section.locator('figure')).toBeHidden();
  }
  await section.getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(tree).toBeVisible();
  await expect(tree.locator('[data-dt-path] [data-dt-kind="outcome"]')).toHaveCount(0);
  await expect(tree.locator('[aria-pressed="true"]')).toHaveCount(0);
});
test('C01 parallel IE result resets including the independent Table 19 check', async ({ page }) => {
  await page.goto(IE + '#timing');
  const section = page.locator('#timing');
  const tree = section.locator('[data-parallel-tree]');
  await tree.getByRole('button', { name: 'Confirmed surgical PVE within six months of valve surgery' }).click();
  await expect(tree.locator('[data-parallel-results]')).toContainText('Class I');
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(tree).toBeHidden();
  await section.getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(tree.locator('[data-parallel-results] > li')).toHaveCount(0);
  await expect(tree.locator('[aria-pressed="true"]')).toHaveCount(0);
});
test('C01 genuinely shared congenital content and age-specific cardio-oncology stay available in their proper scope', async ({
  page,
}) => {
  await page.goto(TOF);
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(page.locator('#rvot-obstruction .grading-table')).toBeVisible();
  await expect(page.locator('#differential-pulmonary-flow .note')).toBeVisible();
  await expect(page.locator('#rvot-obstruction [data-age-content="adult"]:visible')).toHaveCount(0);
  await page.goto(ONC + '#children-lv-function');
  await expect(page.locator('#children-lv-function .grading-table')).toBeVisible();
  await expect(page.locator('#serial-strain-quality .note')).toBeVisible();
  await expect(page.locator('#strain-surveillance .threshold-list')).toBeHidden();
  await expect(page.locator('#surveillance-note .note')).toBeHidden();
  await expect(page.locator('#paediatric-lv-precision .note')).toBeVisible();
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await expect(page.locator('#strain-surveillance .threshold-list')).toBeVisible();
  await expect(page.locator('#children-lv-function .grading-table')).toBeHidden();
  await expect(page.locator('#paediatric-lv-precision .note')).toBeHidden();
});
test('C01 legacy modality-only preference cannot assume a clinical age group', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('valvia.category', 'TEE');
    localStorage.removeItem('valvia.age-group');
    localStorage.removeItem('valvia.population');
  });
  await page.goto(MR + '#algorithm');
  await expect(page.locator('html')).toHaveAttribute('data-age-group', 'unknown');
  await expect(page.locator('#algorithm figure')).toBeHidden();
  await page.locator('#algorithm').getByRole('button', { name: 'Switch to Adults' }).click();
  await expect(page.locator('#algorithm figure')).toBeVisible();
});
