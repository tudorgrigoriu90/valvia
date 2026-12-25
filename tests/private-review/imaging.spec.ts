import { expect, test } from '@playwright/test';

test('private review inventory and authored source boundaries', async ({ page }) => {
  await page.goto('echo-by-view/');
  const gallery = page.locator('[data-private-echo-view]');
  await expect(gallery).toContainText('46 views, 90 anatomically approved still frames');
  await page.goto('imaging-review/');
  expect(await page.locator('[data-review-item]').count()).toBeGreaterThanOrEqual(471);
  await page.goto('visual-standard-review/');
  await expect(page.locator('svg[data-style]')).toHaveCount(14);
  await page.goto('echo-by-view/tte/01/');
  await expect(page.getByText('Draft acquisition guidance · not clinically reviewed')).toBeVisible();
  expect(await page.locator('a[href*="2019_Comprehensive-TTE.pdf"]').count()).toBe(1);
});

test('exact frame navigation, keyboard controls, zoom and no quiz inference', async ({ page }) => {
  await page.goto('echo-by-view/tte/18/');
  const viewer = page.locator('[data-viewer]');
  const frameButtons = viewer.locator('[data-frame]');
  expect(await frameButtons.count()).toBeGreaterThan(1);
  const target = frameButtons.nth(1);
  const frame = await target.getAttribute('data-frame');
  if (!frame) throw new Error('Missing frame fixture');
  const hash = await target.getAttribute('data-frame-sha');
  await target.focus();
  await page.keyboard.press('Enter');
  await expect(target).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(new RegExp('frame=' + frame));
  expect(await target.getAttribute('data-frame-sha')).toBe(hash);
  await viewer.locator('[data-zoom="in"]').click();
  await viewer.locator('[data-zoom="reset"]').click();
  await viewer.locator('[data-mode="practice"]').click();
  await expect(viewer).toContainText('No independently reviewed quiz targets exist');
  await expect(viewer.locator('[data-quiz-reveal]')).toHaveCount(0);
});

test('pulmonary venous flow and biplane LAVI exact authoring return', async ({ page }) => {
  await page.goto('echo-by-view/tte/29/?frame=29A&mode=measure');
  const pv = page.locator('a[href*="pulmonary-venous-flow-adult/?fromview=29A"]');
  await expect(pv).toBeVisible();
  await pv.click();
  const back = page.locator('[data-authoring-return]');
  await expect(back).toBeVisible();
  await expect(back).toHaveAttribute('href', /echo-by-view\/tte\/29\/\?frame=29A&mode=measure$/);
  await back.click();
  await expect(page.locator('[data-frame="29A"]')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('imaging-review/lavi-biplane-adult/?fromview=09A');
  await expect(page.locator('[data-authoring-return]')).toBeHidden();
  await page.goto('imaging-review/lavi-biplane-adult/?fromview=15B');
  await expect(page.locator('[data-authoring-return]')).toBeVisible();
  await expect(page.locator('[data-authoring-return]')).toHaveAttribute('data-allowed-frames', /16B/);
});

test('VI05 focus and reset preserve both mechanisms; no horizontal page overflow', async ({ page }) => {
  await page.goto('valve-interaction-explorer/?lesions=AS,TR');
  const actual = page.locator('[data-pair-id="VI05"]');
  await expect(actual).toBeVisible();
  await expect(actual.locator('[data-branch]')).toHaveCount(4);
  await actual.locator('[data-path="A"]').click();
  await expect(actual.locator('[data-branch="A"]')).toHaveAttribute('data-highlight', 'true');
  await expect(actual.locator('[data-branch="B"]')).toBeVisible();
  await actual.locator('[data-target="AS"]').click();
  await expect(actual).toContainText('24.75 mmHg');
  await page.locator('[data-pair-reset]').click();
  await expect(page).not.toHaveURL(/lesions=/);
  await expect(actual).toBeVisible();
  await expect(actual.locator('[data-path="both"]')).toHaveAttribute('aria-pressed', 'true');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  expect(overflow).toBe(false);
  await page.emulateMedia({ media: 'print' });
  await expect(actual.locator('[data-branch="B"]')).toBeVisible();
});

test('measurement placement is the same editable artwork layer on method and exact selected frame', async ({
  page,
}) => {
  const figure = page.locator('[data-candidate-figure="mitral-inflow-pw-09d"]');
  await page.goto('imaging-review/mitral-e-a-adult/?fromview=09D');
  await expect(figure).toBeVisible();
  await expect(figure).toContainText('Not clinically reviewed');
  const asset = await figure.locator('img').getAttribute('src');
  const svg = figure.locator('svg');
  const drawing = await svg.innerHTML();
  if (!asset) throw new Error('Missing candidate artwork');
  expect(drawing.length).toBeGreaterThan(100);
  await page.goto('echo-by-view/tte/09/?frame=09D&mode=measure');
  await expect(figure).toBeVisible();
  await expect(figure.locator('img')).toHaveAttribute('src', asset);
  expect(await figure.locator('svg').innerHTML()).toEqual(drawing);
  await page.locator('[data-frame="09A"]').click();
  await expect(figure).toBeHidden();
  await page.locator('[data-frame="09D"]').click();
  await expect(figure).toBeVisible();
  expect(await figure.locator('svg').innerHTML()).toEqual(drawing);
});

test('draft teaching is opt-in, exact-frame only and hidden during measurement or practice', async ({ page }) => {
  await page.goto('echo-by-view/tte/09/?frame=09D');
  const labels = page.locator('[data-draft-label-frame="09D"]');
  await expect(labels).toBeHidden();
  await page.locator('[data-draft-label-toggle]').click();
  await expect(labels).toBeVisible();
  await expect(page.locator('[data-draft-label-legend="09D"]')).toBeVisible();
  await page.locator('[data-frame="09A"]').click();
  await expect(labels).toBeHidden();
  await expect(page.locator('[data-draft-label-frame="09A"]')).toBeVisible();
  await page.locator('[data-mode="measure"]').click();
  await expect(page.locator('[data-draft-label-frame="09A"]')).toBeHidden();
  await page.locator('[data-mode="practice"]').click();
  await expect(page.locator('[data-quiz-reveal]')).toHaveCount(0);
});
