import { expect, test } from '@playwright/test';

const CATALOGUE = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';
const MAGNA = `${CATALOGUE}aortic/bioprosthetic/edwards/magna-ease-3300tfx/`;
const HOMOGRAFT = `${CATALOGUE}aortic/bioprosthetic/other/homograft/`;
const SAPIEN = `${CATALOGUE}aortic/transcatheter/edwards/sapien-3/`;
const AORTA = 'aortic-disease/normal-aortic-dimensions/';
const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-intervention-thresholds/';

test('U08 overflow hint follows the scroll region and disappears at the far edge', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(HOMOGRAFT);
  const scroller = page.locator('.table-scroll');
  const hint = page.locator('[data-table-scroll-hint]');
  await expect(hint).toBeVisible();
  await scroller.focus();
  await expect(scroller).toBeFocused();
  await scroller.evaluate((element) => {
    element.scrollLeft = element.scrollWidth;
  });
  await expect(hint).toBeHidden();
  await scroller.evaluate((element) => {
    element.scrollLeft = 0;
  });
  await expect(hint).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('U08 exact single-record layout preserves cells, distinct denominators, markers and provenance', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(MAGNA);
  const anchor = 'size-23-tsui-2022-1-year';
  const row = page.locator(`#${anchor}`);
  const cells = await row.getByRole('cell').allTextContents();
  const markerLinks = await row.locator('sup a').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
  const select = page.locator('[data-row-view-select]');
  await select.selectOption('size-19-tsui-2022-discharge');
  const shared = page.locator('#size-19-tsui-2022-discharge');
  await expect(shared.locator('[data-cell-provenance]:visible')).toHaveCount(1);
  await expect(shared.locator('[data-provenance-label]')).toHaveAttribute(
    'data-provenance-label',
    'Source for MG, EOA: ',
  );
  await expect(shared.locator('td[data-provenance-ref]')).toHaveAttribute(
    'aria-describedby',
    'source-size-19-tsui-2022-discharge-0',
  );
  await select.selectOption(anchor);
  await expect(page.locator('tbody tr[id]:visible')).toHaveCount(1);
  await expect(row).toBeVisible();
  expect(await row.getByRole('cell').allTextContents()).toEqual(cells);
  expect(await row.locator('sup a').evaluateAll((links) => links.map((link) => link.getAttribute('href')))).toEqual(
    markerLinks,
  );
  await expect(row).toContainText('12.2 ± 5.00 (measurement n=90)');
  await expect(row).toContainText('1.6 ± 0.37 (measurement n=82)');
  await expect(row.locator('[data-cell-provenance]:visible')).toHaveCount(2);
  expect(
    await page.locator('.table-scroll').evaluate((element) => element.scrollWidth - element.clientWidth),
  ).toBeLessThanOrEqual(1);
  await expect(page.locator('[data-table-scroll-hint]')).toBeHidden();
  // Distinct settings stay discoverable, and a row's controls are age-gated just like its measurements.
  await page.locator('[data-row-view-all]').click();
  await expect(page.locator('tbody tr[id]:visible')).toHaveCount(18);
  await select.selectOption(anchor);
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await expect(select).toBeHidden();
  await expect(row).toBeHidden();
  await page.emulateMedia({ media: 'print' });
  await expect(row).toBeHidden();
  await expect(page.locator('.print-context').getByText('Population: Children', { exact: true })).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Switch to Adults', exact: true }).click();
  await expect(page.locator('tbody tr[id]:visible')).toHaveCount(18);
});

test('U08 cohort headers stay with the selected record, and direct links restore the full table', async ({ page }) => {
  await page.goto(SAPIEN);
  const table = page.locator('.catalogue-table');
  const viV = table.locator('tbody').filter({ hasText: 'Valve-in-valve, 1 year after the procedure' });
  const anchor = await viV.locator('tr[id]').first().getAttribute('id');
  if (anchor === null) throw new Error('Missing valve-in-valve row');
  await page.locator('[data-row-view-select]').selectOption(anchor);
  await expect(viV.locator('.catalogue-section')).toBeVisible();
  await expect(table.locator('tbody').filter({ hasText: 'Native aortic stenosis' })).toBeHidden();
  const otherAnchor = await table
    .locator('tbody')
    .filter({ hasText: 'Native aortic stenosis' })
    .locator('tr[id]')
    .first()
    .getAttribute('id');
  if (otherAnchor === null) throw new Error('Missing native-AS row');
  await page.evaluate((id) => {
    location.hash = id;
  }, otherAnchor);
  await expect(table.locator(`#${otherAnchor}`)).toBeVisible();
  await expect(page.locator('[data-row-view-select]')).toHaveValue('');
});

test('U03 print fits actual last cells and keeps adult sources, footnotes and row identities', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 1000 });
  for (const path of [MAGNA, HOMOGRAFT, SAPIEN, AORTA]) {
    await page.goto(path);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByText('Society filter: All sources', { exact: true })).toBeVisible();
    await expect(page.locator('.print-context').getByText('Population: Adults', { exact: true })).toBeVisible();
    const geometry = await page.locator('.grading-table td:visible').evaluateAll((cells) =>
      cells.map((cell) => ({
        end: cell.getBoundingClientRect().right,
        overflow: cell.scrollWidth - cell.clientWidth,
        label: getComputedStyle(cell, '::before').content,
      })),
    );
    expect(geometry.length).toBeGreaterThan(0);
    for (const cell of geometry) {
      expect(cell.end).toBeLessThanOrEqual(701);
      expect(cell.overflow).toBeLessThanOrEqual(2);
    }
    if (path === SAPIEN) {
      const nativeCells = page
        .locator('tbody')
        .filter({ hasText: 'Native aortic stenosis' })
        .locator('td[data-record-source]');
      const vivCells = page
        .locator('tbody')
        .filter({ hasText: 'Valve-in-valve, 1 year after the procedure' })
        .locator('td[data-record-source]');
      await expect(nativeCells.first()).toHaveAttribute('data-record-source', /Table A1, p\. 51/);
      await expect(vivCells.first()).toHaveAttribute('data-record-source', /Table A3, p\. 52/);
    }
    if (path === MAGNA) {
      const last = page.locator('.catalogue-table tbody tr[id]').last().locator('td').last();
      await expect(last).toContainText('Single observation: 2.15 (group n=1)');
      await expect(last.locator('[data-cell-provenance]')).toContainText('Table 3, p. 4109');
      await expect(last.locator('sup a').last()).toHaveAttribute('href', '#catalogue-fn-6');
    }
    await page.emulateMedia({ media: 'screen' });
  }
});

test('U03 print a partial or completed decision path, never a dormant branch or wrong population', async ({ page }) => {
  await page.goto(MR + '#algorithm');
  const algorithm = page.locator('#algorithm');
  const tree = algorithm.locator('[data-decision-tree]');
  await tree.getByRole('button', { name: 'Established chronic and stable', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(tree.locator('[data-dt-pool]')).toBeHidden();
  await expect(tree.locator('[data-dt-path] [data-dt-kind="outcome"]')).toHaveCount(0);
  await expect(algorithm.locator('[data-dt-whole]')).toBeHidden();
  await expect(tree.locator('[data-dt-state="active"]')).toBeVisible();
  await page.emulateMedia({ media: 'screen' });
  await tree.getByRole('button', { name: 'Another valve surgery planned', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(tree.locator('[data-dt-path] [data-dt-kind="outcome"]')).toContainText('Class I');
  await expect(tree.locator('[data-dt-pool]')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await page.emulateMedia({ media: 'print' });
  await expect(algorithm.locator('figure')).toBeHidden();
  await expect(algorithm.locator('[data-age-notice]')).toBeVisible();
});
