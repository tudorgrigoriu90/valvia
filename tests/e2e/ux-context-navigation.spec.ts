import { expect, test } from '@playwright/test';

const IE = 'valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/';
const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/';
const LONG = 'diastolic-function-and-filling-pressures/diastolic-special-populations/';
const PROSTHESES = 'prosthetic-valves-and-valve-interventions/prosthetic-valve-reference-values/';
const GLOSSARY = 'reference-and-methodology/abbreviations-and-glossary/';

test('U01 recovers a shared ESC section from ASE only after explicit, temporary consent', async ({ page }) => {
  await page.goto(IE);
  await page.getByRole('group', { name: 'Show values from' }).getByRole('button', { name: /^ASE/ }).click();
  await page.goto('./');
  await page.goto(IE + '#other-indications');
  const section = page.locator('#other-indications');
  const context = page.getByRole('complementary', { name: 'Shared link context' });
  await expect(section).toBeHidden();
  await expect(context).toContainText('ESC/EACVI content');
  await context.getByRole('button', { name: 'Show this section' }).click();
  await expect(section).toBeVisible();
  await expect(section.getByRole('heading', { level: 2 })).toBeFocused();
  await expect(section).toHaveAttribute('data-shared-link-target', '');
  expect(await page.evaluate(() => localStorage.getItem('valvia.society'))).toBe('ase');
  await context.getByRole('button', { name: 'Restore ASE' }).click();
  await expect(section).toBeHidden();
  await context.getByRole('button', { name: 'Show this section' }).click();
  await page.goto(MR + '#p-eroa');
  await expect(page.locator('html')).toHaveAttribute('data-society', 'ase');
  await expect(page.locator('#p-eroa')).toBeFocused();
  await page.goBack();
  // A full reload or a browser-restored document is acceptable, but no preference overwrite is.
  expect(await page.evaluate(() => localStorage.getItem('valvia.society'))).toBe('ase');
});

test('U01 source recovery does not override an incompatible population', async ({ page }) => {
  await page.goto(IE);
  await page.getByRole('group', { name: 'Show values from' }).getByRole('button', { name: /^ASE/ }).click();
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await page.goto(IE + '#other-indications');
  const section = page.locator('#other-indications');
  const context = page.getByRole('complementary', { name: 'Shared link context' });
  await expect(context).toContainText('outside the selected population or view');
  await expect(section.locator('.note')).toBeHidden();
  await expect(page.locator('html')).toHaveAttribute('data-age-group', 'paediatric');
  await context.getByRole('button', { name: 'Use Adults for this link', exact: true }).click();
  await expect(context).toContainText('ESC/EACVI content');
  await expect(section).toBeHidden();
  await context.getByRole('button', { name: 'Show this section' }).click();
  await expect(section.locator('.note')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-age-group', 'adult');
});

test('U01 non-existent anchor offers actual page contents and a same-page glossary link resolves', async ({ page }) => {
  await page.goto(IE + '#deleted-row');
  const context = page.getByRole('complementary', { name: 'Shared link context' });
  await expect(context).toContainText('no replacement has been assumed');
  await context.getByRole('link', { name: 'On this page' }).click();
  await expect(page).toHaveURL(/#on-this-page$/);
  await page.goto(GLOSSARY);
  const target = page.locator('.glossary__entry[id]').first();
  const id = await target.getAttribute('id');
  await page.evaluate((fragment) => {
    location.hash = fragment ?? '';
  }, id);
  await expect(target).toBeFocused();
  await expect(target).toHaveAttribute('data-shared-link-target', '');
});

test('U10 compact contents navigation expands, jumps and returns without changing history on scroll', async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto(LONG);
  const menu = page.getByRole('navigation', { name: 'On this page' });
  const details = menu.locator('[data-jump-contents]');
  await expect(details).not.toHaveAttribute('open', '');
  await expect(details.locator('summary')).toContainText('On this page (18)');
  await details.locator('summary').click();
  const destination = details.locator('li a').last();
  const hash = await destination.getAttribute('href');
  await destination.click();
  await expect(details).not.toHaveAttribute('open', '');
  expect(new URL(page.url()).hash).toBe(hash);
  const section = page.locator(hash ?? '#missing');
  await expect(section.getByRole('heading', { level: 2 })).toBeFocused();
  await section.getByRole('link', { name: 'Back to section menu' }).click();
  await expect(details).toHaveAttribute('open', '');
  await expect(destination).toBeFocused();
  await page.evaluate(() => {
    window.scrollTo(0, document.body.scrollHeight);
  });
  await expect(page).toHaveURL(/#on-this-page$/);
});

test('U10 and U11 keep population, view and section menu readable at narrow and desktop widths', async ({ page }) => {
  await page.goto(LONG);
  for (const width of [320, 360, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(page.locator('.population-header [data-current-age="adult"]')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await expect(page.locator('.jump-menu--long')).toHaveCSS('position', 'sticky');
  await page.setViewportSize({ width: 320, height: 800 });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '180%';
  });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  for (const name of ['TEE', 'Stress echo']) {
    await page.getByRole('button', { name, exact: true }).click();
    await expect(page.locator('.population-header [data-current-age="paediatric"]')).toBeVisible();
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await expect(page.locator('.population-header [data-current-age="adult"]')).toBeVisible();
});

test('U11 explains empty sources and retains saved context; redundant directory filter is absent', async ({ page }) => {
  await page.goto(LONG);
  const filter = page.getByRole('group', { name: 'Show values from' });
  await expect(filter).toContainText('No sections from ESC/EACVI on this page');
  await filter.getByRole('button', { name: /^ESC/ }).click();
  await page.reload();
  await expect(page.locator('[data-society-empty="esc"]')).toBeVisible();
  await page.goto(PROSTHESES);
  await expect(page.getByRole('group', { name: 'Show values from' })).toHaveCount(0);
});

test('U11 a modality-only preference explicitly retains unconfirmed population', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('valvia.category', 'TEE');
    localStorage.removeItem('valvia.age-group');
    localStorage.removeItem('valvia.population');
  });
  await page.goto(MR);
  await expect(page.locator('.population-header [data-current-age="unknown"]')).toBeVisible();
  await expect(page.locator('#quantitative-grading .grading-table')).toBeHidden();
});

test('U11 inaccessible storage stays fail-closed until an explicit age selection', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Storage unavailable');
      },
    });
  });
  await page.goto(MR + '#quantitative-grading');
  await expect(page.locator('.population-header [data-current-age="unknown"]')).toBeVisible();
  await expect(page.locator('#quantitative-grading table')).toBeHidden();
  await page.getByRole('button', { name: 'Children', exact: true }).click();
  await page.getByRole('button', { name: 'TEE', exact: true }).click();
  await expect(page.locator('.population-header [data-current-age="paediatric"]')).toBeVisible();
  await expect(page.locator('#quantitative-grading table')).toBeHidden();
  await page.reload();
  await expect(page.locator('.population-header [data-current-age="unknown"]')).toBeVisible();
  await expect(page.locator('#quantitative-grading table')).toBeHidden();
  await page.getByRole('button', { name: 'Adults', exact: true }).click();
  await expect(page.locator('#quantitative-grading table')).toBeVisible();
});
