import { expect, test } from '@playwright/test';

// CH-96: canonical URL, content-derived descriptions and link-preview tags (decision PO-10).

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
  expect(description).toContain('Not yet clinically reviewed: verify every value against the original guideline.');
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
