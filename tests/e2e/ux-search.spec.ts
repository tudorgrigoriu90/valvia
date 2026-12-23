import { expect, test } from '@playwright/test';

// U02 fault injection deliberately excludes the service worker so intercepted failures reach Pagefind.
test.describe('search failure recovery', () => {
  test.use({ serviceWorkers: 'block' });

  test('a new query clears old results before debounce; failed fragments are not an empty result', async ({ page }) => {
    await page.goto('./');
    const search = page.getByRole('search');
    const box = search.getByRole('searchbox');
    await box.fill('TAPSE');
    await expect(search.locator('[data-search-results] li').first()).toBeVisible();
    let blocked = true;
    await page.route('**/pagefind/fragment/**', (route) => (blocked ? route.abort() : route.continue()));
    await box.fill('aortic stenosis');
    await expect(search.locator('[data-search-results] li')).toHaveCount(0);
    await expect(search.locator('[data-search-status]')).toContainText('Search unavailable');
    await expect(search.getByText('No results', { exact: true })).toHaveCount(0);
    await expect(search.getByRole('link', { name: 'Browse by category' })).toBeVisible();
    blocked = false;
    await search.getByRole('button', { name: 'Retry' }).click();
    await expect(search.getByRole('link', { name: /Aortic stenosis: severity grading/ })).toBeVisible();
  });

  test('failed index import, metadata and chunk fetches offer retry rather than zero results', async ({ page }) => {
    for (const resource of ['**/pagefind/pagefind.js', '**/pagefind/pagefind-entry.json*', '**/pagefind/index/**']) {
      await page.goto('./');
      await page.route(resource, (route) => route.abort());
      const search = page.getByRole('search');
      await search.getByRole('searchbox').fill('EROA');
      await expect(search.locator('[data-search-status]')).toContainText('Search unavailable');
      await page.unroute(resource);
      await search.getByRole('button', { name: 'Retry' }).click();
      await expect(search.getByRole('link', { name: /Primary MR: severity grading/ })).toBeVisible();
    }
  });

  test('slow A then B then clear never repaints old results', async ({ page }) => {
    let release!: () => void;
    let requested!: () => void;
    const held = new Promise<void>((resolve) => (release = resolve));
    const started = new Promise<void>((resolve) => (requested = resolve));
    let first = true;
    await page.route('**/pagefind/fragment/**', async (route) => {
      if (first) {
        first = false;
        requested();
        await held;
      }
      await route.continue().catch(() => undefined);
    });
    await page.goto('./');
    const search = page.getByRole('search');
    const box = search.getByRole('searchbox');
    await box.fill('TAPSE');
    await started;
    await box.fill('Wilkins');
    await expect(search.getByRole('link', { name: /Wilkins score/ })).toBeVisible();
    release();
    await box.fill('');
    await expect(search.locator('.search-results li')).toHaveCount(0);
    await expect(search.locator('[data-search-status]')).toHaveText('');
  });
});

test('search is available on topic pages, opens with keyboard and restores focus on Escape', async ({ page }) => {
  await page.goto('aortic-disease/normal-aortic-dimensions/');
  const open = page.getByRole('button', { name: 'Search', exact: true });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Find a topic or valve' });
  const box = dialog.getByRole('searchbox');
  await expect(box).toBeFocused();
  await box.fill('EROA');
  await expect(dialog.getByRole('link', { name: /Primary MR: severity grading/ })).toBeVisible();
  await box.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();
  await page.locator('h1').click();
  await page.keyboard.press('/');
  await expect(box).toBeFocused();
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(open).toBeFocused();
});

test('broad searches say Showing until exhausted and continue to unique additional results', async ({ page }) => {
  await page.goto('./');
  const search = page.getByRole('search');
  await search.getByRole('searchbox').fill('valve');
  await expect(search.locator('[data-search-status]')).toHaveText('Showing 10 results');
  await search.getByRole('button', { name: 'Show more' }).click();
  await expect(search.locator('[data-search-status]')).toHaveText('Showing 20 results');
  const links = await search
    .locator('.search-results li > a:first-child')
    .evaluateAll((items) => items.map((item) => item.getAttribute('href')));
  expect(links).toHaveLength(20);
  expect(new Set(links).size).toBe(20);
});
