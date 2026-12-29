import { test, expect, type BrowserContext, type Page } from '@playwright/test';

const fixture =
  process.env.VALVIA_INSIGHTS_ORIGIN === 'https://insights.invalid' &&
  process.env.VALVIA_SITE === 'https://fixture.invalid' &&
  process.env.VALVIA_INSIGHTS_MODE === 'active';
const key = 'valvia.insights.choice';
test.skip(!fixture, 'Uses only the local, synthetic Insights build.');
test.use({ serviceWorkers: 'block' });
async function intercept(context: BrowserContext) {
  const requests: string[] = [];
  await context.route('https://insights.invalid/**', async (route) => {
    const request = route.request();
    const headers = await request.allHeaders();
    expect(request.url()).toBe('https://insights.invalid/v1/count');
    expect(headers.referer).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
    if (request.method() === 'POST') requests.push(request.postData() ?? '');
    await route.fulfill({
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': headers.origin ?? '',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST',
      },
    });
  });
  return requests;
}
async function search(page: Page, term = 'LAVI') {
  const box = page.locator('#search-input');
  await box.fill(term);
  await box.press('Enter');
}
async function saved(page: Page) {
  return page.evaluate((k) => localStorage.getItem(k), key);
}
test('one refusal, one distinct return and no further invitation', async ({ page, context }) => {
  const requests = await intercept(context);
  await page.goto('./');
  const invite = page.locator('[data-ins-invite]');
  await expect(invite).toBeVisible();
  await expect(invite.getByRole('button', { name: 'Allow analytics' })).toBeVisible();
  await expect(invite.locator('[data-ins-share-misses]')).toHaveCount(1);
  await expect(invite.locator('[data-ins-allow]')).toHaveCount(0);
  expect(await saved(page)).toBeNull();
  await invite.getByRole('button', { name: 'No thanks' }).click();
  const first = await saved(page);
  expect(first).toContain('"allowed":false');
  await page.reload();
  await page.goto('measurement-atlas/mr-volume/');
  await page.goBack();
  await expect(page.locator('[data-ins-reminder]')).toBeHidden();
  const concurrent = await context.newPage();
  await concurrent.goto('./');
  await expect(concurrent.locator('[data-ins-reminder]')).toBeHidden();
  await expect.poll(() => concurrent.evaluate(() => sessionStorage.getItem('valvia.insights.seen'))).toBe('yes');
  await page.close();
  await concurrent.close();
  const second = await context.newPage();
  await second.goto('./');
  const reminder = second.locator('[data-ins-reminder]');
  await expect(reminder).toBeVisible();
  await expect(reminder.getByRole('button')).toHaveCount(1);
  await expect(reminder.getByRole('button')).toHaveText('Dismiss');
  expect(await saved(second)).toBe(first);
  // Ignore it and navigate. The one-time flag was already consumed.
  await second.goto('privacy/');
  await expect(second.locator('[data-ins-status]')).toContainText('Statistics are off');
  await second.close();
  const third = await context.newPage();
  await third.goto('./');
  await search(third);
  await expect(third.locator('[data-search-results] a').first()).toBeVisible();
  await expect(third.locator('[data-ins-invite]')).toBeHidden();
  await expect(third.locator('[data-ins-reminder]')).toBeHidden();
  expect(await saved(third)).toBe(first);
  expect(requests).toEqual([]);
});
test('opt-in covers future actions, never sends text and stops on withdrawal in another tab', async ({
  page,
  context,
}) => {
  const requests = await intercept(context);
  await page.goto('privacy/');
  await page.locator('[data-ins-yes]').click();
  expect(await saved(page)).toContain('"allowed":true');
  await page.goto('./');
  expect(requests).toEqual([]);
  const marker = 'SyntheticValviaGap4982';
  await search(page, marker);
  await expect.poll(() => requests.length).toBe(2);
  expect(requests.join('')).not.toContain(marker);
  for (const payload of requests) {
    expect(JSON.parse(payload)).toEqual({
      version: expect.stringMatching(/^v1-[0-9a-f]{20}$/),
      metric: expect.stringMatching(/^(search|zero)$/),
      code: 'unknown',
      count: 1,
    });
  }
  await search(page);
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await expect.poll(() => requests.filter((r) => r.includes('"lavi"')).length).toBe(1);
  await page.locator('[data-search-results] a').first().press('Enter');
  await expect.poll(() => requests.filter((r) => r.includes('"selected"')).length).toBe(1);
  await page.goto('measurement-atlas/mr-volume/');
  await expect.poll(() => requests.some((r) => r.includes('"open"') && r.includes('"atlas"'))).toBe(true);
  const settings = await context.newPage();
  await settings.goto('privacy/');
  await expect(settings.locator('[data-ins-status]')).toContainText('Statistics are on');
  await settings.locator('[data-ins-no]').click();
  const n = requests.length;
  await settings.close();
  await page.goto('./');
  await search(page);
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await page.goto('privacy/');
  await expect(page.locator('[data-ins-status]')).toContainText('Statistics are off');
  expect(requests).toHaveLength(n);
  expect(await page.evaluate(() => localStorage.getItem('valvia.insights.reminder'))).toBeNull();
  await page.close();
  const fresh = await context.newPage();
  await fresh.goto('./');
  await expect(fresh.locator('[data-ins-reminder]')).toBeHidden();
});
test('closing never counts, prompts once per visit, expires without renewal', async ({ page, context }) => {
  const requests = await intercept(context);
  await page.goto('./');
  await expect(page.locator('[data-ins-invite]')).toBeVisible();
  await page.locator('[data-ins-close]').click();
  await search(page, 'LVOT VTI');
  await page.reload();
  await search(page);
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await expect(page.locator('[data-ins-invite]')).toBeHidden();
  expect(await saved(page)).toBeNull();
  await page.goto('privacy/');
  await page.locator('[data-ins-yes]').click();
  await page.evaluate((k) => {
    localStorage.setItem(
      k,
      JSON.stringify({
        version: document.documentElement.dataset.insightsRevision,
        allowed: true,
        expires: Date.now() - 1,
      }),
    );
  }, key);
  await page.reload();
  await expect(page.locator('[data-ins-status]')).toContainText('Statistics are off');
  await page.goto('measurement-atlas/mr-volume/');
  await page.goto('./');
  expect(requests).toEqual([]);
});
test('storage unavailable or obsolete permission cannot authorise requests', async ({ page, context }) => {
  const requests = await intercept(context);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new Error('disabled');
      },
    });
  });
  await page.goto('privacy/');
  await expect(page.locator('[data-ins-yes]')).toBeDisabled();
  await page.goto('./');
  await search(page);
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await expect(page.locator('[data-ins-invite]')).toBeHidden();
  expect(requests).toEqual([]);
});

test('a slow first invitation never replays a search before consent', async ({ page, context }) => {
  const requests = await intercept(context);
  const loaded: string[] = [];
  let release!: () => void;
  const delayed = new Promise<void>((done) => {
    release = done;
  });
  await context.route('**/_astro/insights.*.js', async (route) => {
    loaded.push(route.request().url());
    await delayed;
    await route.continue();
  });
  try {
    await page.goto('./', { waitUntil: 'domcontentloaded' });
    const invite = page.locator('[data-ins-invite]');
    const box = page.locator('#search-input');
    await expect(invite).toBeHidden();
    await expect.poll(() => loaded.length).toBeGreaterThan(0);
    await box.fill('SyntheticLazyInitialGap');
    await expect(page.locator('[data-search-status]')).toHaveText('No results');
    await box.press('Enter');
    await box.fill('SyntheticLazyReplacementGap');
    await expect(page.locator('[data-search-status]')).toHaveText('No results');
    release();
    await expect(invite).toHaveAttribute('data-mounted', '');
    await expect(invite).toBeVisible();
    expect(requests).toEqual([]);
    expect(await saved(page)).toBeNull();
    await invite.getByRole('button', { name: 'No thanks' }).click();
    expect(requests).toEqual([]);
  } finally {
    release();
  }
});

test('first invitation is usable while the ordinary search engine is still loading', async ({ page, context }) => {
  const requests = await intercept(context);
  let release!: () => void;
  const delayed = new Promise<void>((done) => {
    release = done;
  });
  let waiting = false;
  await context.route('**/_astro/Search.astro*.js', async (route) => {
    waiting = true;
    await delayed;
    await route.continue();
  });
  try {
    await page.goto('./', { waitUntil: 'commit' });
    await expect.poll(() => waiting).toBe(true);
    const invite = page.locator('[data-ins-invite]');
    await expect(invite).toBeVisible();
    await invite.getByRole('button', { name: 'No thanks' }).click();
    expect(requests).toEqual([]);
    await expect(invite).toBeHidden();
    release();
    await expect(page.locator('#search-input')).toBeVisible();
    expect(requests).toEqual([]);
  } finally {
    release();
  }
});
