import { expect, test, type Page } from '@playwright/test';

// CH-96: canonical URL, content-derived descriptions and link-preview tags; CH-97: JSON-LD (decision PO-10).

const LEAF = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/';
const MODEL =
  'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/aortic/bioprosthetic/abbott/epic/';

const meta = (selector: string) => `meta[${selector}]`;

test('every page has an absolute canonical URL ending in its own path, and Open Graph tags', async ({ page }) => {
  await page.goto(LEAF);
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(canonical).toMatch(new RegExp(`^https://[^/]+/.*${LEAF}$`));
  await expect(page.locator(meta('property="og:url"'))).toHaveAttribute('content', canonical ?? '');
  await expect(page.locator(meta('property="og:title"'))).toHaveAttribute('content', /· Valvia$/);
  await expect(page.locator(meta('property="og:image"'))).toHaveAttribute('content', /^https:\/\/.+\/og-image\.png$/);
  await expect(page.locator(meta('name="twitter:card"'))).toHaveAttribute('content', 'summary_large_image');
});

test('a topic description names its sources and its review status', async ({ page }) => {
  await page.goto(LEAF);
  const description = (await page.locator(meta('name="description"')).getAttribute('content')) ?? '';
  expect(description).toMatch(/^Primary MR: severity grading/);
  expect(description).toMatch(/ASE|ESC/);
  expect(description).toContain('Verify every value against the original guideline.');
  expect(description).not.toContain('Not yet clinically reviewed');
  await expect(page.locator(meta('property="og:description"'))).toHaveAttribute('content', description);
});

test('a catalogue model description lists its sizes and source', async ({ page }) => {
  await page.goto(MODEL);
  await expect(page.locator(meta('name="description"'))).toHaveAttribute(
    'content',
    /Epic \(Aortic › Bioprosthetic › Abbott\): normal prosthetic valve Doppler values by size \(.*mm.*\) from ASE 2024\./,
  );
});

test('the social preview image is served', async ({ request }) => {
  const response = await request.get('og-image.png');
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/png');
});

test('the 404 page has no canonical URL', async ({ page }) => {
  await page.goto('./404.html');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
});

const structuredData = async (page: Page): Promise<unknown[]> =>
  (await page.locator('script[type="application/ld+json"]').allTextContents()).map(
    (text) => JSON.parse(text) as unknown,
  );

test('the home page describes the site as a WebSite', async ({ page }) => {
  await page.goto('./');
  const [data] = await structuredData(page);
  expect(data).toMatchObject({ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Valvia' });
});

test('a topic page is a MedicalWebPage for clinicians that cites its documents, with a breadcrumb trail', async ({
  page,
}) => {
  await page.goto(LEAF);
  const blocks = await structuredData(page);
  expect(blocks).toHaveLength(1);
  const graph = (blocks[0] as { '@graph': Record<string, unknown>[] })['@graph'];
  const [webPage, trail] = graph;
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(webPage).toMatchObject({
    '@type': 'MedicalWebPage',
    url: canonical,
    audience: { '@type': 'MedicalAudience', audienceType: 'Clinician' },
  });
  expect(webPage).toHaveProperty('lastReviewed', '2026-12-23');
  const citations = webPage?.citation as { url?: string }[];
  expect(citations.length).toBeGreaterThan(0);
  expect(citations.some((c) => c.url?.startsWith('https://doi.org/'))).toBe(true);
  const items = (trail as { itemListElement: { name: string; item: string }[] }).itemListElement;
  expect(items[0]?.name).toBe('Home');
  expect(items.at(-1)?.item).toBe(canonical);
});

test('a catalogue model page cites ASE 2024 in its structured data', async ({ page }) => {
  await page.goto(MODEL);
  const [data] = await structuredData(page);
  const [webPage] = (data as { '@graph': { citation: { datePublished: string }[] }[] })['@graph'];
  expect(webPage?.citation.map((c) => c.datePublished)).toContain('2024');
});

test('llms.txt summarises the site for AI assistants with absolute links to served pages (CH-98)', async ({
  request,
  baseURL,
}) => {
  const response = await request.get('llms.txt');
  expect(response.headers()['content-type']).toContain('text/plain');
  const text = await response.text();
  expect(text).toMatch(/^# Valvia\n\n> /);
  expect(text).toContain('verify every value against the original guideline');
  const links = [...text.matchAll(/\]\((https:\/\/[^)]+)\)/g)].map((m) => m[1] ?? '');
  expect(links.length).toBeGreaterThan(50);
  const root = /^Sitemap: (\S+)sitemap\.xml$/m.exec(await (await request.get('robots.txt')).text())?.[1] ?? '';
  expect(links.every((link) => link.startsWith(root))).toBe(true);
  expect(links.some((link) => link.includes('/primary-mr-severity-grading/'))).toBe(true);
  for (const link of links.slice(0, 5)) {
    expect((await request.get(`${baseURL ?? ''}${link.slice(root.length)}`)).status()).toBe(200);
  }
});

test('home search metadata describes Valvia without changing its visible identity', async ({ page }) => {
  await page.goto('./');
  await expect(page).toHaveTitle('Valvia | Free Echocardiography Reference & Measurement Atlas');
  await expect(page.locator(meta('property="og:title"'))).toHaveAttribute('content', await page.title());
  await expect(page.locator('h1')).toHaveText('Valvia echocardiography reference and measurement atlas');
  await expect(page.locator('.wordmark__text')).toHaveText('Valvia');
  await expect(page.locator('.wordmark__motto')).toHaveText('Echocardiography knowledge for everyone.');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  const verification = page.locator('meta[name="google-site-verification"]');
  if (canonical === 'https://valvia-echo.se/')
    await expect(verification).toHaveAttribute('content', 'wf-_5RJjaBxLn6tIs__fclJfoZYUmrAz746BYmL8yIA');
  else await expect(verification).toHaveCount(0);
  await page.goto(LEAF);
  await expect(page.locator('meta[name="google-site-verification"]')).toHaveCount(0);
});

test('same-name valve models and topics have context-specific browser titles and unchanged headings', async ({
  page,
}) => {
  for (const [path, title, heading] of [
    [MODEL, 'Abbott Epic (aortic) | Doppler data by size · Valvia', 'Abbott Epic'],
    [MODEL.replace('/aortic/', '/mitral/'), 'Abbott Epic (mitral) | Doppler data by size · Valvia', 'Abbott Epic'],
    [
      'diastolic-function-and-filling-pressures/diastolic-special-populations/',
      'Diastolic function in special populations · Valvia',
      'Special populations',
    ],
    ['special-populations/', 'Echo in special populations and athletes · Valvia', 'Special populations'],
  ] as const) {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('h1')).toHaveText(heading);
  }
});

test('template parents include reviewed text outside the noindex illustration', async ({ page, request }) => {
  await page.goto('measurement-atlas/mitral-e-a-adult/');
  await expect(page.locator('[data-template-summary]')).toContainText(
    'between the open mitral leaflet tips during diastole',
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  const asset = await request.get('atlas-assets/M06.html');
  expect(await asset.text()).toContain('noindex');
});

test('priority advertising destinations have useful static content and clean canonicals with tracking parameters', async ({
  browser,
  baseURL,
}) => {
  if (baseURL === undefined) throw new Error('Missing test base URL');
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    for (const path of [
      'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/',
      'measurement-atlas/analysis/lvot-vti-adult/',
      'diastolic-function-and-filling-pressures/diastolic-dysfunction-grading/',
    ]) {
      const response = await page.goto(path + '?utm_source=google&utm_medium=cpc');
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).not.toBeEmpty();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(path + '$'));
      expect(await page.locator('main').innerText()).not.toContain('Page not found');
    }
  } finally {
    await context.close();
  }
});
