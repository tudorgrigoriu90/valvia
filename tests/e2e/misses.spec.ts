import { expect, test, type BrowserContext, type Page } from '@playwright/test';

const origin = 'https://insights.invalid';
const fixture =
  process.env.VALVIA_INSIGHTS_ORIGIN === origin &&
  process.env.VALVIA_SITE === 'https://fixture.invalid' &&
  process.env.VALVIA_INSIGHTS_MODE === 'active' &&
  process.env.VALVIA_INSIGHTS_MISSES === 'reviewed-v1';
test.skip(!fixture, 'Only the synthetic search wording fixture is eligible.');
test.use({ serviceWorkers: 'block' });

const first = 'UnlistedSyntheticTopic';
const gibberish = 'fjrkdnfjeoelnfflfi';
const example = 'Mustard procedure';
const sensitive = 'UnlistedSyntheticTopic 19999999-9999';

async function capture(context: BrowserContext, baseURL: string | undefined) {
  const local = new URL(baseURL ?? 'about:blank');
  expect(['localhost', '127.0.0.1']).toContain(local.hostname);
  const counts: string[] = [];
  const misses: unknown[] = [];
  await context.route('**/*', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    if (url.origin === local.origin) return route.continue();
    if (url.origin !== origin || !['/v1/count', '/v1/miss'].includes(url.pathname)) {
      await route.abort();
      throw new Error('Unexpected non-fixture destination');
    }
    expect(req.url()).toBe(origin + url.pathname);
    expect(['POST', 'OPTIONS']).toContain(req.method());
    const headers = await req.allHeaders();
    expect(headers.referer).toBeUndefined();
    expect(headers.authorization).toBeUndefined();
    expect(headers.cookie).toBeUndefined();
    if (req.method() === 'POST') {
      const body = req.postData() ?? '';
      if (url.pathname === '/v1/miss') misses.push(JSON.parse(body));
      else {
        for (const phrase of [first, gibberish, example, sensitive]) expect(body).not.toContain(phrase);
        counts.push(body);
      }
    }
    await route.fulfill({
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': local.origin,
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST',
      },
    });
  });
  return { counts, misses };
}

async function submit(page: Page, query: string) {
  const input = page.locator('#search-input');
  await input.fill(query);
  await input.press('Enter');
}

async function invite(page: Page) {
  await page.goto('./');
  const choice = page.locator('[data-ins-invite] [data-ins-share-misses]');
  await expect(choice).toBeVisible();
  await expect(choice).toHaveText('Allow analytics');
  await expect(page.locator('[data-ins-invite] [data-ins-allow]')).toHaveCount(0);
  await expect(page.locator('[data-ins-invite] .ins-actions button')).toHaveCount(2);
  await expect(page.locator('[data-ins-invite] input[type=checkbox]')).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
  return choice;
}

test('sharing words is separate from sharing counters', async ({ context, page, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  await page.goto('privacy/');
  await page.locator('[data-ins-yes]').click();
  await page.goto('./');
  await submit(page, gibberish);
  await expect.poll(() => counts.some((body) => body.includes('"zero"'))).toBe(true);
  expect(misses).toEqual([]);
  await page.goto('privacy/');
  await expect(page.locator('[data-ins-miss-yes]')).toBeEnabled();
  await page.locator('[data-ins-miss-yes]').click();
  await expect(page.locator('[data-ins-miss-no]')).toBeEnabled();
  await page.goto('./');
  await submit(page, gibberish);
  await expect.poll(() => misses.length).toBe(1);
});

test('declining never shares a phrase when the combined option is available', async ({ page, context, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  await invite(page);
  await page.locator('[data-ins-decline]').click();
  await submit(page, gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  await page.goto('privacy/');
  await expect(page.locator('[data-ins-status]')).toContainText('Statistics are off');
  expect(counts).toEqual([]);
  expect(misses).toEqual([]);
});

test('only future submitted zeroes send wording, once per lookup', async ({ page, context, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  const choice = await invite(page);
  await choice.click();
  const version = await page.locator('html').getAttribute('data-insights-revision');
  expect(version).toMatch(/^v1-[0-9a-f]{20}$/);
  await submit(page, 'LAVI');
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await expect.poll(() => counts.some((body) => body.includes('"lavi"'))).toBe(true);
  const box = page.locator('#search-input');
  await box.fill(gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  expect(misses).toEqual([]);
  await box.press('Enter');
  await expect.poll(() => misses.length).toBe(1);
  await box.press('Enter');
  await submit(page, sensitive);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  await submit(page, example);
  // A future clinical update may add this synonym. Only a genuine zero should yield a packet.
  const status = page.locator('[data-search-status]');
  await expect(status).toHaveText(/^(No results|(?:Showing )?\d+ results?)$/);
  const expected = [{ version, query: gibberish }];
  if ((await status.textContent()) === 'No results') expected.push({ version, query: example });
  await expect.poll(() => misses).toEqual(expected);
  const persisted = await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]));
  for (const term of [first, gibberish, example, sensitive]) expect(persisted).not.toContain(term);

  const other = await context.newPage();
  await other.goto('privacy/');
  await expect(other.locator('[data-ins-miss-status]')).toBeVisible();
  await other.locator('[data-ins-miss-no]').click();
  await expect(other.locator('[data-ins-miss-yes]')).toBeEnabled();
  await expect(other.locator('[data-ins-status]')).toContainText('Statistics are on');
  await page.bringToFront();
  const before = counts.filter((body) => body.includes('"zero"')).length;
  await submit(page, gibberish);
  await expect.poll(() => counts.filter((body) => body.includes('"zero"')).length).toBeGreaterThan(before);
  expect(misses).toEqual(expected);
});

test('a failed index cannot contribute a miss', async ({ context, page, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  const choice = await invite(page);
  await choice.click();
  await context.route('**/pagefind/**', (route) => route.abort());
  await page.reload();
  await submit(page, gibberish);
  await expect(page.locator('[data-search-error]')).toBeVisible();
  await page.goto('privacy/');
  await expect(page.locator('[data-ins-miss-no]')).toBeEnabled();
  expect(counts).toEqual([]);
  expect(misses).toEqual([]);
});

test('wording-only choice is independent, consent expires, and stop-all prevents future submissions', async ({
  page,
  context,
  baseURL,
}) => {
  const { counts, misses } = await capture(context, baseURL);
  await page.goto('privacy/');
  await page.locator('[data-ins-miss-yes]').click();
  await expect(page.locator('[data-ins-status]')).toContainText('Statistics are off');
  await expect(page.locator('[data-ins-miss-status]')).toContainText('wording is on');
  await page.goto('./');
  await submit(page, first);
  await expect.poll(() => misses.length).toBe(1);
  expect(counts).toEqual([]);

  await page.goto('privacy/');
  await page.locator('[data-ins-stop-all]').click();
  await expect(page.locator('[data-ins-miss-status]')).toContainText('wording is off');
  await page.goto('./');
  await submit(page, gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  expect(misses).toHaveLength(1);
  await page.goto('privacy/');
  await page.locator('[data-ins-miss-yes]').click();
  await page.evaluate(() => {
    const k = 'valvia.insights.choice';
    const current: unknown = JSON.parse(localStorage.getItem(k) ?? '{}');
    if (!current || typeof current !== 'object') throw new Error('Missing consent fixture');
    localStorage.setItem(k, JSON.stringify({ ...current, expires: Date.now() - 1 }));
  });
  await page.goto('./');
  await submit(page, gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  expect(misses).toHaveLength(1);
  expect(counts).toEqual([]);
});

test('closing the invitation without a selection does not grant consent', async ({ context, page, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  await invite(page);
  await page.locator('[data-ins-close]').click();
  await submit(page, gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
  expect(counts).toEqual([]);
  expect(misses).toEqual([]);
});

test('cold deep links invite before search without stealing focus or sharing data', async ({
  context,
  page,
  baseURL,
}) => {
  const { counts, misses } = await capture(context, baseURL);
  await page.goto('measurement-atlas/mr-volume/');
  const banner = page.locator('[data-ins-invite]');
  await expect(banner).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Allow analytics' })).toBeVisible();
  await expect(banner.getByRole('button', { name: 'No thanks' })).toBeVisible();
  await expect(banner.getByRole('link', { name: 'Privacy & settings' })).toBeVisible();
  expect(await banner.evaluate((element) => element.contains(document.activeElement))).toBe(false);
  expect(await page.evaluate(() => localStorage.getItem('valvia.insights.choice'))).toBeNull();
  expect(counts).toEqual([]);
  expect(misses).toEqual([]);
  await banner.getByRole('button', { name: 'Allow analytics' }).click();
  const choice = await page.evaluate(
    () => JSON.parse(localStorage.getItem('valvia.insights.choice') ?? '{}') as unknown,
  );
  expect(choice).toMatchObject({ allowed: true, misses: true });
  await expect(banner).toBeHidden();
  expect(counts).toEqual([]);
  expect(misses).toEqual([]);
});

test('settled zero results collect once without Enter; editing cancels prior result', async ({
  context,
  page,
  baseURL,
}) => {
  const { counts, misses } = await capture(context, baseURL);
  const choice = await invite(page);
  await choice.click();
  const box = page.locator('#search-input');
  await box.fill('UnlistedSyntheticDraft');
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  await box.fill('LAVI');
  await expect(page.locator('[data-search-results] a').first()).toBeVisible();
  await box.fill(gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  expect(misses).toEqual([]);
  await expect.poll(() => misses.length).toBe(1);
  expect(misses).toEqual([
    { version: await page.locator('html').getAttribute('data-insights-revision'), query: gibberish },
  ]);
  await box.press('Enter');
  await expect.poll(() => counts.filter((body) => body.includes('"zero"')).length).toBe(1);
  expect(misses).toHaveLength(1);
});

test('accepting after a settled no-result lookup never replays it', async ({ context, page, baseURL }) => {
  const { counts, misses } = await capture(context, baseURL);
  const choice = await invite(page);
  const box = page.locator('#search-input');
  await box.fill(first);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  await page.waitForTimeout(2200);
  expect(misses).toEqual([]);
  expect(counts).toEqual([]);
  await choice.click();
  await page.waitForTimeout(2200);
  expect(misses).toEqual([]);
  expect(counts).toEqual([]);
  await box.fill(gibberish);
  await expect(page.locator('[data-search-status]')).toHaveText('No results');
  await expect.poll(() => misses.length).toBe(1);
  expect(misses).toEqual([
    { version: await page.locator('html').getAttribute('data-insights-revision'), query: gibberish },
  ]);
});
