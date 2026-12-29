import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const MR = 'valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/';
const ASD = 'congenital-heart-disease-paediatric-and-adult/atrial-septal-defect/';
for (const legacy of ['adult', 'paediatric', 'TEE', 'stress', 'invalid']) {
  test('all canonical roots coexist, ignoring legacy category ' + legacy, async ({ page }) => {
    await page.addInitScript((value) => {
      localStorage.setItem('valvia.category', value);
      localStorage.setItem('valvia.age-group', value);
      localStorage.setItem('valvia.population', value);
    }, legacy);
    await page.goto('./');
    await expect(page.locator('[data-category-choice]')).toHaveCount(0);
    await page.locator('#categories-heading').click();
    await expect(page.locator('[data-home-section=references] .category-card:visible')).toHaveCount(17);
    for (const name of [/Paediatric echocardiography/, /Transoesophageal echocardiography/, /Stress echocardiography/])
      await expect(page.getByRole('link', { name }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /Adult congenital heart disease/ }).first()).toBeVisible();
    await page.goto(MR);
    await expect(page.getByRole('table', { name: 'Quantitative grading of chronic MR' })).toBeVisible();
    await expect(page.locator('#quantitative-grading [data-scope-label]')).toHaveText('Adults');
  });
}
test('independent verified pairs retain own scope and history', async ({ page }) => {
  await page.goto(ASD);
  const a = page.locator('#rims'),
    b = page.locator('#small-asd');
  for (const section of [a, b]) {
    await expect(section.locator('[data-age-content=adult]:visible')).not.toHaveCount(0);
    await expect(section.locator('[data-age-content=paediatric]:visible')).toHaveCount(0);
  }
  await a.getByRole('radio', { name: 'Children' }).check();
  await expect(a.locator('[data-age-content=adult]:visible')).toHaveCount(0);
  await expect(a.locator('[data-age-content=paediatric]:visible')).not.toHaveCount(0);
  await expect(b.locator('[data-age-content=adult]:visible')).not.toHaveCount(0);
  await b.getByRole('radio', { name: 'Children' }).check();
  await page.goBack();
  await expect(a.getByRole('radio', { name: 'Children' })).toBeChecked();
  await expect(b.getByRole('radio', { name: 'Adults' })).toBeChecked();
  await page.emulateMedia({ media: 'print' });
  await expect(a.locator('[data-age-content=adult]:visible')).toHaveCount(0);
  await expect(b.locator('[data-age-content=paediatric]:visible')).toHaveCount(0);
});
test('paediatric exact anchors are revealed and invalid scope never substitutes adult values', async ({ page }) => {
  await page.goto(ASD);
  const id = await page.locator('#rims li[data-age-content=paediatric]').first().getAttribute('id');
  if (!id) throw new Error('Missing exact row');
  await page.goto(ASD + '#' + id);
  await expect(page.locator('#' + id)).toBeVisible();
  await expect(page.locator('#rims').getByRole('radio', { name: 'Children' })).toBeChecked();
  await page.goto(ASD + '?section=rims&age=adult#' + id);
  await expect(page.getByRole('complementary', { name: 'Shared link context' })).toContainText(
    'No alternative population',
  );
  await expect(page.locator('#' + id)).toBeHidden();
  await page.getByRole('button', { name: 'Open available labelled content' }).click();
  await expect(page.locator('#' + id)).toBeVisible();
});
test('native no-JS fallback shows both locally labelled datasets in print', async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  const base = test.info().project.use.baseURL;
  if (!base) throw new Error('baseURL missing');
  await page.goto(new URL(ASD, base).href);
  await expect(page.locator('#rims [data-age-content=adult]:visible')).not.toHaveCount(0);
  await expect(page.locator('#rims [data-age-content=paediatric]:visible')).not.toHaveCount(0);
  await expect(page.locator('#rims [data-value-scope]:visible').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#rims [data-age-content=adult]:visible')).not.toHaveCount(0);
  await expect(page.locator('#rims [data-age-content=paediatric]:visible')).not.toHaveCount(0);
  await ctx.close();
});
test('compact header fits 320px and passes axe on interior page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(MR);
  await expect(page.locator('.header-search input')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect(
    (
      await new AxeBuilder({ page })
        .include('.site-header')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
        .analyze()
    ).violations,
  ).toEqual([]);
});
test('a saved and copied local scope reopens the precise paediatric dataset', async ({ page }) => {
  await page.goto(ASD);
  const a = page.locator('#rims');
  await a.getByRole('radio', { name: 'Children' }).check();
  await a.getByRole('button', { name: /Save section:.*Paediatric/ }).click();
  await expect(a.getByRole('button', { name: /Remove saved section:.*Paediatric/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await page.goto('saved/');
  await page.locator('[data-saved-links] a').filter({ hasText: 'Paediatric' }).click();
  await expect(page).toHaveURL(/\?section=rims&age=paediatric#rims$/);
  await expect(a.getByRole('radio', { name: 'Children' })).toBeChecked();
  await a.locator('[data-section-share] summary').click();
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('blocked')) } }),
  );
  await a.locator('[data-section-copy]').click();
  await expect(a.locator('[data-section-copy-status] a')).toHaveAttribute(
    'href',
    /\?section=rims&age=paediatric#rims$/,
  );
});
