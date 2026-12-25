import { expect, test, type Page } from '@playwright/test';

// CH-116: logo (trileaflet valve + V) and brand colours chosen by the product owner: deep navy #0A2745, muted turquoise #4FB7AE.

const NAVY = 'rgb(10, 39, 69)';
const TURQUOISE = 'rgb(79, 183, 174)';

const fill = async (page: Page, part: string): Promise<string> =>
  page
    .locator(`.wordmark svg .logo__${part}`)
    .first()
    .evaluate((el) => getComputedStyle(el).fill);

test('the header mark uses the brand navy and turquoise, and the wordmark is navy', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./');
  expect(await fill(page, 'ring')).toBe(NAVY);
  expect(await fill(page, 'disc')).toBe(NAVY);
  expect(await fill(page, 'leaflets')).toBe(TURQUOISE);
  expect(await fill(page, 'cusp')).toBe('rgb(255, 255, 255)');
  const wordmark = await page.locator('.wordmark').evaluate((el) => getComputedStyle(el).color);
  expect(wordmark).toBe(NAVY);
});

test('in dark mode the mark gets a white ring, as on the app icon', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  expect(await fill(page, 'ring')).toBe('rgb(255, 255, 255)');
  expect(await fill(page, 'disc')).toBe(NAVY);
});

test('the app icon and manifest use the brand colours', async ({ request }) => {
  const icon = await (await request.get('icon.svg')).text();
  expect(icon).toContain('#0A2745');
  expect(icon).toContain('#4FB7AE');
  const manifest = (await (await request.get('manifest.webmanifest')).json()) as { theme_color: string };
  expect(manifest.theme_color).toBe('#0A2745');
});

test('the selected nummulite chamber geometry is consistent in header and app icon', async ({ page, request }) => {
  await page.goto('./');
  const chamber = page.locator('.wordmark svg [data-nummulite-coil]');
  await expect(chamber).toBeVisible();
  expect(await chamber.evaluate((el) => getComputedStyle(el).stroke)).toBe(TURQUOISE);
  const path = await chamber.getAttribute('d');
  expect(path?.match(/M/g)).toHaveLength(22);
  const icon = await (await request.get('icon.svg')).text();
  const iconPath = /data-nummulite-coil=""\s+d="([^"]+)"/.exec(icon)?.[1];
  expect(iconPath?.replace(/\s+/g, ' ').trim()).toBe(path?.replace(/\s+/g, ' ').trim());
  await page.emulateMedia({ colorScheme: 'dark' });
  expect(await chamber.evaluate((el) => getComputedStyle(el).stroke)).toBe(TURQUOISE);
  await expect(page.locator('.wordmark svg')).toHaveCSS(
    'width',
    (page.viewportSize()?.width ?? 0) >= 768 ? '80px' : '48px',
  );
});

test('header fossil mark and wordmark scale to approved desktop and mobile dimensions', async ({ page }) => {
  for (const width of [320, 360, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('./');
    const mark = page.locator('.wordmark svg');
    await expect(mark).toHaveCSS('width', width >= 768 ? '80px' : '48px');
    await expect(mark).toHaveCSS('height', width >= 768 ? '80px' : '48px');
    await expect(page.locator('.wordmark__text > span:first-child')).toHaveCSS(
      'font-size',
      width >= 768 ? '40px' : '24px',
    );
    await expect(page.locator('.wordmark')).toHaveAccessibleName('Valvia home');
    if (width >= 768) {
      const motto = page.locator('.wordmark__motto');
      await expect(motto).toHaveText('Echocardiography knowledge for everyone.');
      await expect(motto).toBeVisible();
      const text = await page.locator('.wordmark__text > span:first-child').boundingBox();
      const phrase = await motto.boundingBox();
      if (!text || !phrase) throw new Error('Missing brand text');
      expect(Math.abs(text.x - phrase.x)).toBeLessThan(2);
      expect(phrase.y).toBeGreaterThanOrEqual(text.y + text.height - 1);
    } else await expect(page.locator('.wordmark__motto')).toBeHidden();
    await expect(page.locator('.header-search input')).toBeVisible();
    await expect(page.locator('[data-category-choice]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
  }
});
