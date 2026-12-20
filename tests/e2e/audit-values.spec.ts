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

test('Hancock I mitral 31 and 33 mm carry the inverted-gradient caution; 27 and 29 mm do not', async ({ page }) => {
  await page.goto(
    'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/mitral/bioprosthetic/medtronic/hancock-i-or-not-specified/',
  );
  const note = page.locator('ol.footnotes li', { hasText: 'this row is under verification' });
  await expect(note).toHaveCount(1);
  const id = await note.getAttribute('id');
  const marked = page.locator(`tr:has(a[href="#${String(id)}"])`);
  await expect(marked).toHaveCount(2);
  await expect(marked.nth(0)).toContainText('4.86');
  await expect(marked.nth(1)).toContainText('3.87');
  await expect(marked.nth(0).locator(`a[href="#${String(id)}"]`)).toBeVisible();
});
