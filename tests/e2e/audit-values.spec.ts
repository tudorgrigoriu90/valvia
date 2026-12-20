import { expect, test } from '@playwright/test';

// Pre-launch audit 2026-12-20, finding 06: a directional threshold printed as a range of proposed cut-offs keeps
// its operator in the main display, the accessible text and a plain-text copy.

test('stress echo ranges keep the published direction', async ({ page }) => {
  await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/');
  await page.getByRole('button', { name: 'Stress echo', exact: true }).click();
  const list = page.locator('#valvular-cut-offs');
  for (const text of ['≥ 10–13 mm²', '< 4–5 %', '> 18–20 mmHg']) {
    await expect(list.getByText(text, { exact: false }).first()).toBeVisible();
  }
  const copied = await list.innerText();
  expect(copied).not.toMatch(/(^|[^≥><≤ ])\s10–13 mm²/);
});

test('VA ECMO weaning LVEF keeps its direction', async ({ page }) => {
  await page.goto('cardiomyopathies-and-heart-failure/left-ventricular-assist-devices/');
  await expect(page.locator('#ecmo-weaning').getByText('≥ 20–25 %', { exact: false }).first()).toBeVisible();
});
