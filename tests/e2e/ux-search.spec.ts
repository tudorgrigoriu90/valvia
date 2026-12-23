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

test('strong model intent uses the dedicated catalogue finder, not an ambiguous first visit', async ({ page }) => {
  await page.goto('./');
  const form = page.getByRole('search');
  const box = form.getByRole('searchbox');
  await box.fill('Magna Ease 23');
  const rows = form.locator('[data-search-model-results] a');
  await expect(rows).toHaveCount(3);
  await expect(rows.filter({ hasText: 'Discharge' })).toHaveCount(2);
  await expect(rows.filter({ hasText: /1 year/i })).toHaveCount(1);
  const anchors = await rows.evaluateAll((items) => items.map((item) => item.getAttribute('href')?.split('#')[1]));
  expect(anchors.sort()).toEqual([
    'size-23-mayr-2021-discharge',
    'size-23-tsui-2022-1-year',
    'size-23-tsui-2022-discharge',
  ]);
  await box.fill('mitral Mosaic 25 mm');
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toHaveAttribute('href', /\/mitral\/bioprosthetic\/medtronic\/mosaic\/#size-25$/);
  await box.fill('Mosaic 25');
  await expect(rows).toHaveCount(3);
  for (const position of ['Aortic', 'Mitral', 'Tricuspid'])
    await expect(rows.filter({ hasText: position })).toHaveCount(1);
});

test('exact parameters offer their canonical anchor as well as the topic link', async ({ page }) => {
  await page.goto('./');
  const form = page.getByRole('search');
  await form.getByRole('searchbox').fill('TAPSE');
  const section = form.getByRole('link', { name: 'Go to: TAPSE' }).first();
  await expect(section).toHaveAttribute('href', /#p-tapse$/);
  await section.click();
  await expect(page.locator('#p-tapse')).toBeVisible();
});

test.describe('independent valve finder during index outage', () => {
  test.use({ serviceWorkers: 'block' });
  test('shows exact model rows and marks general search unavailable', async ({ page }) => {
    await page.route('**/pagefind/pagefind-entry.json*', (route) => route.abort());
    await page.goto('./');
    const form = page.getByRole('search');
    await form.getByRole('searchbox').fill('Magna Ease 23');
    await expect(form.locator('[data-search-model-results] a')).toHaveCount(3);
    await expect(form.locator('[data-search-status]')).toHaveText(
      'General search unavailable. Showing valve finder matches only.',
    );
  });
});
