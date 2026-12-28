import { test, expect, type Page } from '@playwright/test';
import { approvedAtlas } from '../../site/lib/tte-atlas';

// Draft builds intentionally lack the approved TTE reader; its production tests run when the release is enabled.
test.skip(!approvedAtlas(), 'These controls belong to the approved TTE reader');

async function fullscreen(page: Page) {
  const box = page.locator('[data-atlas-fullscreen]');
  await expect(box).toBeVisible();
  const viewport = page.viewportSize();
  const bounds = await box.boundingBox();
  expect(bounds?.width).toBeCloseTo(viewport?.width ?? 0, 0);
  expect(bounds?.height).toBeCloseTo(viewport?.height ?? 0, 0);
  expect(bounds?.y).toBe(0);
  await expect(box.locator('[data-exit-fullscreen]')).toBeInViewport();
  return box;
}

test('the live illustration keeps its settings on opening, rotating, changing section and exiting', async ({
  page,
}) => {
  await page.goto('measurement-atlas/analysis/rheumatic-ms-cw-adult/?method=mitral-pressure-half-time');
  const signal = page.locator('[data-signal][data-vf-active]');
  const view = page.locator('[data-acquisition]');
  const drawing = signal.locator('.vf-trace > svg');
  await drawing.scrollIntoViewIfNeeded();
  await expect(drawing).toBeVisible();
  const top = await page.evaluate(() => window.scrollY);
  await drawing.click();
  const box = await fullscreen(page);
  await expect(box.locator('[data-exit-fullscreen]')).toBeFocused();
  await signal.getByRole('button', { name: 'Labels', exact: true }).click();
  await signal.locator('[data-page-step=next]').click();
  await expect(signal.locator('[data-page-step=next]')).toBeDisabled();
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(signal.locator('[data-open-fullscreen]')).toBeFocused();
  await expect(signal.locator('[data-vf=signal][data-option=labels]')).toHaveAttribute('aria-pressed', 'true');
  await expect(drawing).toHaveAttribute('aria-label', /mean gradient/);
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - top)).toBeLessThan(3);
  await signal.locator('[data-open-fullscreen]').press('Enter');
  await signal.locator('[data-jump-part=acquisition]').click();
  await expect(view.locator('.vf-window > svg')).toBeVisible();
  await view.getByRole('button', { name: 'Detail', exact: true }).click();
  await page.setViewportSize({ width: 780, height: 360 });
  await fullscreen(page);
  await expect(view.locator('[data-vf=zoom]')).toHaveAttribute('aria-pressed', 'true');
  await view.locator('[data-jump-part=signal]').click();
  await expect(signal.locator('[data-page-step=previous]')).toBeDisabled();
  await expect(drawing).toHaveAttribute('aria-label', /Pressure half-time/);
  await box.locator('[data-exit-fullscreen]').click();
  await expect(page.locator('[data-ig-expanded]')).toHaveCount(0);
  await expect(page.locator('header[inert]')).toHaveCount(0);
});

test('a single image in each section keeps the section switch without adding paging arrows', async ({ page }) => {
  await page.goto('measurement-atlas/mv-planimetry/');
  await page.locator('[data-acquisition] [data-open-fullscreen]').click();
  const box = await fullscreen(page);
  await expect(box.locator('[data-page-step]')).toHaveCount(0);
  await box.locator('[data-jump-part=signal]').click();
  await expect(box.locator('[data-signal] .vf-trace > svg')).toBeVisible();
  await box.locator('[data-jump-part=acquisition]').click();
  await expect(box.locator('[data-acquisition] .vf-window > svg')).toBeVisible();
  await box.locator('[data-exit-fullscreen]').click();
  await expect(box).toHaveCount(0);
});

test('the Reference popup keeps its measurement on exit and the next Escape returns to the row', async ({ page }) => {
  await page.goto(
    'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/rheumatic-ms-severity-grading/#p-pressure-half-time',
  );
  const origin = page.locator('#p-pressure-half-time .method-link');
  await origin.click();
  const reader = page.locator('.method-reader');
  await reader.locator('[data-picture] > svg').click();
  const box = await fullscreen(page);
  await reader.locator('[data-part=acquisition]').click();
  await expect(reader.locator('[data-picture] > svg')).toHaveAttribute('aria-label', /Mitral inflow/);
  await reader.locator('[data-part=signal]').click();
  await reader.locator('[data-page-step=next]').click();
  await expect(reader.locator('[data-reading]')).toContainText('8.3 mmHg');
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(reader).toBeVisible();
  await expect(reader.locator('[data-reading]')).toContainText('8.3 mmHg');
  await page.keyboard.press('Escape');
  await expect(reader).toHaveCount(0);
  await expect(origin).toBeFocused();
});

test('a custom layout keeps its iframe, detail control and selected tracing', async ({ page }) => {
  await page.goto('measurement-atlas/mitral-e-a-adult/');
  const doc = page.frameLocator('[data-template-stage] iframe');
  const open = doc.locator('[data-open-fullscreen]').first();
  await expect(open).toBeVisible();
  await open.evaluate((el) => {
    el.ownerDocument.body.setAttribute('data-instance-check', 'unchanged');
  });
  await doc.locator('.anatomy svg:visible').first().click();
  const box = await fullscreen(page);
  await doc.getByRole('button', { name: 'Detail', exact: true }).click();
  await expect(doc.locator('.detail svg').first()).toBeVisible();
  await doc.locator('[data-jump-part=signal]').click();
  await doc.locator('[data-page-step=next]:visible').first().click();
  await expect(doc.locator('#ratio')).toBeChecked();
  await page.keyboard.press('Escape');
  await expect(box).toHaveCount(0);
  await expect(doc.locator('body')).toHaveAttribute('data-instance-check', 'unchanged');
  await expect(doc.locator('#ratio')).toBeChecked();
});
