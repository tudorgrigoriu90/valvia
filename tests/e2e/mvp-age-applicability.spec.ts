import { expect, test } from '@playwright/test';
const V = 'valvular-heart-disease/';
const MR = V + 'mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';
const AR = V + 'aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-intervention-thresholds/';
const AS = V + 'aortic-valve-disease/aortic-stenosis/asymptomatic-severe-as/';
const IE = V + 'infective-endocarditis/endocarditis-surgical-thresholds/';
const TOF = 'congenital-heart-disease-paediatric-and-adult/repaired-tetralogy-of-fallot/';
const ONC = 'cardio-oncology/ctrcd-definitions/';
test('adult algorithm deep links carry explicit scope even with stale paediatric preferences', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('valvia.category', 'paediatric');
  });
  for (const url of [MR, AR, AS]) {
    await page.goto(url + '#algorithm');
    const section = page.locator('#algorithm');
    await expect(section.locator('[data-scope-label]')).toHaveText('Adults');
    await expect(section.locator('figure')).toBeVisible();
    await expect(section.locator('[data-local-age-control]')).toHaveCount(0);
    await page.emulateMedia({ media: 'print' });
    await expect(section.locator('figure')).toBeVisible();
    await page.emulateMedia({ media: 'screen' });
  }
});
test('adult intervention and parallel IE trees clear explicit reset outcomes', async ({ page }) => {
  await page.goto(MR + '#algorithm');
  const tree = page.locator('#algorithm [data-decision-tree]');
  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  await expect(tree.locator('[data-dt-path] [data-dt-kind=outcome]')).toContainText('Class I');
  await tree.getByRole('button', { name: 'Start again', exact: true }).click();
  await expect(tree.locator('[data-dt-path] [data-dt-kind=outcome]')).toHaveCount(0);
  await page.goto(IE + '#timing');
  const parallel = page.locator('#timing [data-parallel-tree]');
  await parallel.getByRole('button', { name: 'Confirmed surgical PVE within six months of valve surgery' }).click();
  await expect(parallel.locator('[data-parallel-results]')).toContainText('Class I');
  await parallel.getByRole('button', { name: 'Start again', exact: true }).first().click();
  await expect(parallel.locator('[data-parallel-results] > li')).toHaveCount(0);
});
test('shared congenital statements and two independently labelled cardiotoxicity populations', async ({ page }) => {
  await page.goto(TOF);
  await page.locator('#rvot-obstruction').getByRole('radio', { name: 'Children' }).check();
  await expect(page.locator('#rvot-obstruction .grading-table')).toBeVisible();
  await expect(page.locator('#rvot-obstruction [data-age-content=adult]:visible')).toHaveCount(0);
  await expect(page.locator('#differential-pulmonary-flow [data-scope-label]')).toHaveText('Adults and children');
  await page.goto(ONC + '#children-lv-function');
  await expect(page.locator('#children-lv-function .grading-table')).toBeVisible();
  await expect(page.locator('#children-lv-function [data-scope-label]')).toHaveText('Paediatric');
  await expect(page.locator('#strain-surveillance .threshold-list')).toBeVisible();
  await expect(page.locator('#strain-surveillance [data-scope-label]')).toHaveText('Adults');
  await expect(page.locator('#serial-strain-quality [data-scope-label]')).toHaveText('Adults and children');
  await expect(page.locator('#paediatric-lv-precision .note')).toBeVisible();
});
