import { expect, test, type Page } from '@playwright/test';

// Pre-launch audit 2026-12-20, finding 20: a model search with a size opens the matching row; the model generation is
// never read as a size, a missing size is said plainly and pooled rows are never substituted.

const searchFor = async (page: Page, query: string) => {
  await page.goto('./');
  const search = page.getByRole('search', { name: 'Search topics and parameters' });
  await search.getByRole('searchbox', { name: 'Search' }).fill(query);
  return search;
};

test('SAPIEN 3 26 opens the 26 mm row, highlighted, with the other sizes still in the table', async ({ page }) => {
  const search = await searchFor(page, 'SAPIEN 3 26');
  const result = search.getByRole('link', { name: /^SAPIEN 3/ }).first();
  await expect(result).toContainText('26 mm row');
  await expect(result).toContainText('Aortic');
  await expect(result).toHaveAttribute('href', /sapien-3\/#size-26$/);
  await result.click();
  const row = page.locator('tr#size-26');
  await expect(row).toBeInViewport();
  await expect(row.locator('th')).toHaveCSS(
    'background-color',
    await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--color-warning-bg)';
      document.body.append(probe);
      const colour = getComputedStyle(probe).color;
      probe.remove();
      return colour;
    }),
  );
  await expect(page.locator('tbody tr[id^="size-"]')).not.toHaveCount(1);
});

test('SAPIEN 3 26 mm works the same; SAPIEN 3 alone asks for no size', async ({ page }) => {
  let search = await searchFor(page, 'SAPIEN 3 26 mm');
  await expect(search.getByRole('link', { name: /^SAPIEN 3/ }).first()).toHaveAttribute('href', /#size-26$/);
  search = await searchFor(page, 'SAPIEN 3');
  const result = search.getByRole('link', { name: /^SAPIEN 3/ }).first();
  await expect(result).toBeVisible();
  await expect(result).not.toHaveAttribute('href', /#/);
  await expect(search.locator('.search-results__size')).toHaveCount(0);
});

test('an unavailable size is said plainly and opens the whole table, not a pooled row', async ({ page }) => {
  const search = await searchFor(page, 'SAPIEN 3 21');
  const result = search.getByRole('link', { name: /^SAPIEN 3/ }).first();
  await expect(result).toContainText('No 21 mm row in this table: all sizes shown');
  await expect(result).not.toHaveAttribute('href', /#/);
});

test('a mitral model search names the position and opens the mitral row', async ({ page }) => {
  const search = await searchFor(page, 'Mitris 29');
  const result = search.getByRole('link', { name: /Edwards Mitris/ }).first();
  await expect(result).toContainText('Mitral');
  await expect(result).toContainText('29 mm row');
  await result.click();
  await expect(page.locator('tr#size-29')).toBeInViewport();
});

test('native and valve-in-valve cohorts have their own section headers', async ({ page }) => {
  await page.goto(
    'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/aortic/transcatheter/edwards/sapien-3/',
  );
  const headers = page.locator('tr.catalogue-section th[scope="colgroup"]');
  await expect(headers).toHaveText(['Native aortic stenosis', 'Valve-in-valve, 1 year after the procedure']);
});
