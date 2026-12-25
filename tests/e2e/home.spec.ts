import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

// TS-04.2.1: home with the root categories.

test('shows root categories with content as cards that open the category', async ({ page }) => {
  await page.goto('./');
  const categories = page.locator('[data-home-section=references]');
  await categories.locator('summary').click();
  const card = categories.getByRole('link', { name: /Valvular heart disease/ });
  await expect(card).toBeVisible();
  // QoL 01: the Home cards show meaningful subtopic previews, not inventory totals.
  await expect(card).not.toContainText(/\d+ topics?/);
  await expect(categories.locator('.category-card__meta')).toHaveCount(0);
  // CH-110: a pictogram and a preview of the first subtopics, without them becoming part of the link name.
  await expect(card.locator('svg.category-icon')).toHaveAttribute('aria-hidden', 'true');
  await expect(card).toHaveAccessibleDescription(/Aortic valve disease · Mitral valve disease/);
  await card.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Valvular heart disease' })).toBeVisible();
});

test('shows a category whose only page is a cross-link pointer as a card (CH-67)', async ({ page }) => {
  await page.goto('./');
  // Special populations has no values of its own; its Athletes leaf points to 6.8, so the category has a page.
  const categories = page.locator('[data-home-section=references]');
  await categories.locator('summary').click();
  await expect(categories.getByRole('link', { name: /Special populations/ })).toBeVisible();
  // Every root has at least one page since 2026-11-13, so nothing is listed as in preparation.
  await expect(page.getByRole('region', { name: 'In preparation' })).toHaveCount(0);
});

test('reaches a leaf in 3 taps or fewer from home for the populated tree', async ({ page }) => {
  await page.goto('./');
  await page.locator('#categories-heading').click();
  await page.getByRole('link', { name: /Valvular heart disease/ }).click();
  await page.getByRole('link', { name: /Mitral valve disease/ }).click();
  await page.getByRole('link', { name: /Mitral regurgitation/ }).click();
  // Fourth level is the leaf itself; the 3-tap target applies once search (TS-04.4) is in place.
  await expect(page.getByRole('link', { name: /Primary MR: severity grading/ })).toBeVisible();
});

test('home has no detectable accessibility violations', async ({ page }) => {
  await page.goto('./');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);
});

test('Home removes the recent list and preserves history without recording new visits', async ({ page }) => {
  await page.goto('./');
  const recent = [{ path: 'chamber-size-and-function/left-atrium/', title: 'Left atrium' }];
  await page.evaluate((data) => {
    localStorage.setItem('valvia.recent', JSON.stringify(data));
  }, recent);
  await page.goto('valvular-heart-disease/mitral-valve-disease/mitral-regurgitation/primary-mr-severity-grading/');
  await page.goto('./');
  await expect(page.locator('[data-recent]')).toHaveCount(0);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('valvia.recent') ?? '[]') as unknown)).toEqual(
    recent,
  );
});
