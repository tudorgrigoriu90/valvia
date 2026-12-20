import { expect, test, type Page } from '@playwright/test';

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

// Finding 19: identical parameter labels (mitral mean gradient > 15, > 18, > 10 mmHg) keep their lesion, protocol and
// meaning beside the value, on desktop and at 360 px, without relying on colour or footnotes.
test.describe('stress table keeps context beside each value', () => {
  const rowFor = (page: Page, criterion: string) => page.locator('#valvular-cut-offs tbody tr', { hasText: criterion });

  test('each mitral mean gradient row names its lesion, protocol and meaning', async ({ page }) => {
    await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/');
    await page.getByRole('button', { name: 'Stress echo', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Exercise and dobutamine stress echo');
    const table = page.locator('#valvular-cut-offs table');
    await expect(table.getByRole('columnheader')).toHaveText(['Context', 'Measurement', 'Criterion', 'Interpretation']);
    await expect(rowFor(page, '> 15 mmHg')).toContainText('Mitral stenosis · exercise (ESE)');
    await expect(rowFor(page, '> 18 mmHg')).toContainText('Mitral stenosis · dobutamine (DSE)');
    await expect(rowFor(page, '> 10 mmHg')).toContainText('Mitral valve prosthesis · exercise or dobutamine');
    await expect(rowFor(page, '> 10 mmHg')).toContainText('Prosthesis dysfunction or patient–prosthesis mismatch');
    await expect(rowFor(page, '> 7 mmHg')).toContainText('protocol not specified');
    await expect(rowFor(page, '≥ 60 mmHg')).toContainText('Lesion not specified in the table');
  });

  test('at 360 px each value stays in one card with its labelled context and no horizontal scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('stress-echocardiography/exercise-echo-in-valvular-disease/');
    await page.getByRole('button', { name: 'Stress echo', exact: true }).click();
    const row = rowFor(page, '> 18 mmHg');
    const context = row.locator('td[data-label="Context"]');
    const criterion = row.locator('td[data-label="Criterion"]');
    await expect(context).toBeVisible();
    const [contextBox, criterionBox, rowBox] = await Promise.all([
      context.boundingBox(),
      criterion.boundingBox(),
      row.boundingBox(),
    ]);
    expect(contextBox && criterionBox && rowBox).toBeTruthy();
    if (contextBox && criterionBox && rowBox) {
      expect(contextBox.y).toBeGreaterThanOrEqual(rowBox.y);
      expect(criterionBox.y + criterionBox.height).toBeLessThanOrEqual(rowBox.y + rowBox.height + 1);
    }
    const scroll = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(scroll).toBeLessThanOrEqual(0);
  });
});
