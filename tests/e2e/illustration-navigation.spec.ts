import { expect, test, type Locator, type Page } from '@playwright/test';
import { approvedAtlas } from '../../site/lib/tte-atlas';

test.skip(!approvedAtlas(), 'These controls belong to the approved TTE reader');

const rv = 'chamber-size-and-function/right-ventricle/rv-systolic-function/';
const ms = 'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/rheumatic-ms-severity-grading/';
const ar = 'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-severity-grading/';
const mr =
  'prosthetic-valves-and-valve-interventions/prosthetic-mitral-valve/prosthetic-mitral-valve-regurgitation-grading/';
const next = (slot: Locator) => slot.locator('[data-page-step="next"]');
const previous = (slot: Locator) => slot.locator('[data-page-step="previous"]');

async function openGuide(page: Page, path: string, anchor: string) {
  await page.goto(path + '#' + anchor);
  const link = page.locator('#' + anchor + ' .method-link');
  await link.click();
  const reader = page.locator('.method-reader');
  const picture = reader.locator('[data-picture] > svg');
  await expect(picture).toBeVisible();
  return { link, reader, picture };
}

test('FAC carries the selected RV contour into the Atlas and one Back restores the original row', async ({ page }) => {
  const { reader, picture, link } = await openGuide(page, rv, 'p-rv-fractional-area-change');
  await expect(picture).toHaveAttribute('aria-label', /end-diastole/);
  const initial = await reader.locator('[data-open-method]').getAttribute('href');
  await expect(previous(reader)).toBeDisabled();
  await next(reader).click();
  await expect(next(reader)).toBeDisabled();
  await next(reader).press('ArrowRight');
  await expect(picture).toHaveAttribute('aria-label', /end-systole/);
  await expect(reader.locator('[data-open-method]')).not.toHaveAttribute('href', initial ?? '');
  await expect(reader.locator('[data-enlarge]')).toHaveAttribute('aria-pressed', 'false');
  await reader.locator('[data-open-method]').click();

  const art = page.locator('[data-atlas-code="M04"] [data-acquisition][data-vf-active]');
  const contour = art.locator('.vf-window > svg');
  await expect(contour).toHaveAttribute('aria-label', /end-systole/);
  await page.reload();
  await expect(contour).toHaveAttribute('aria-label', /end-systole/);
  await expect(art.locator('.vf-title h3')).toContainText('end-systole');
  await expect(art.locator('figcaption p')).toContainText('smallest RV cavity');
  await expect(next(art)).toBeDisabled();
  await next(art).press('ArrowLeft');
  await expect(contour).toHaveAttribute('aria-label', /end-diastole/);
  await expect(art.locator('figcaption p')).toContainText('end-diastolic cavity');
  await expect(next(art)).toBeFocused();
  await expect(previous(art)).toBeDisabled();
  await page.keyboard.press('ArrowRight');
  await expect(contour).toHaveAttribute('aria-label', /end-systole/);
  await page.goBack();
  await expect(link).toBeFocused();
  await expect(reader).toHaveCount(0);
});

test('FAC arrows fit a narrow reader and stay usable when enlarged', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  const { reader, picture } = await openGuide(page, rv, 'ase-2025-grading--rv-fractional-area-change--5');
  for (const arrow of [previous(reader), next(reader)]) {
    await expect(arrow).toBeInViewport({ ratio: 0.95 });
    await expect(arrow).toHaveAccessibleName(/.+/);
  }
  await reader.locator('[data-enlarge]').click();
  await next(reader).click();
  await expect(picture).toHaveAttribute('aria-label', /end-systole/);
  await expect(reader.locator('[data-enlarge]')).toHaveAttribute('aria-pressed', 'true');
  await reader.locator('[data-enlarge]').click();
  await previous(reader).press('ArrowLeft');
  await expect(picture).toHaveAttribute('aria-label', /end-diastole/);
  expect(await reader.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('mitral measurement arrows update the worked value and disappear for the single acquisition', async ({ page }) => {
  const { reader, link } = await openGuide(page, ms, 'p-pressure-half-time');
  const value = reader.locator('[data-reading]');
  await expect(value).toContainText('PHT 154 ms');
  await reader.locator('[data-part="acquisition"]').click();
  await expect(reader.locator('[data-page-step]:visible')).toHaveCount(0);
  await reader.locator('[data-part="signal"]').click();
  await next(reader).click();
  await expect(value).toContainText('8.3 mmHg');
  await expect(value).not.toContainText('PHT');
  await reader.locator('[data-open-method]').click();
  const signal = page.locator('[data-signal][data-vf-active]');
  await expect(signal.locator('.vf-value')).toContainText('8.3 mmHg');
  await expect(page.locator('[data-acquisition] [data-page-step]:visible')).toHaveCount(0);
  await previous(signal).click();
  await expect(signal.locator('.vf-value')).toContainText('PHT 154 ms');
  await page.locator('[data-focus-header] a[data-return-reference]').click();
  await expect(link).toBeFocused();
});

test('aortic acquisition arrows keep the requested PHT panel when changing apical windows', async ({ page }) => {
  const { reader, picture } = await openGuide(page, ar, 'p-pressure-half-time');
  await reader.locator('[data-part="acquisition"]').click();
  await expect(picture).toHaveAttribute('aria-label', /A5C/);
  await next(reader).click();
  await expect(picture).toHaveAttribute('aria-label', /A3C/);
  await reader.locator('[data-open-method]').click();
  const art = page.locator('[data-atlas-code="S23"] [data-acquisition][data-vf-active]');
  const value = page.locator('[data-signal] .vf-value');
  await expect(art.locator('.vf-title h3')).toContainText('A3C');
  await expect(value).toContainText('PHT 254 ms');
  await previous(art).click();
  await expect(art.locator('.vf-title h3')).toContainText('A5C');
  await expect(value).toContainText('PHT 254 ms');
});

test('a complete Atlas article keeps the named site and its paired recording in sync', async ({ page }) => {
  await page.goto('measurement-atlas/mitral-annular-e-prime-adult/');
  const art = page.locator('[data-acquisition][data-vf-active]');
  const signal = page.locator('[data-signal][data-vf-active]');
  await expect(art.locator('.vf-title h3')).toContainText('Septal');
  await next(signal).click();
  await expect(art.locator('.vf-title h3')).toContainText('Lateral');
  await expect(signal.locator('.vf-value')).toContainText('14 cm/s');
  await previous(art).click();
  await expect(signal.locator('.vf-value')).toContainText('10 cm/s');
  await expect(signal.locator('[data-vf="view"][data-option="0"]')).toHaveAttribute('aria-pressed', 'true');
});

test('switching reader sections restarts each series but reopening the active tab or Atlas keeps the image', async ({
  page,
}) => {
  const { reader, picture } = await openGuide(page, mr, 'p-regurgitant-volume');
  const measurement = reader.locator('[data-part="signal"]');
  const counter = reader.locator('.ig-caption');
  await next(reader).click();
  await measurement.click();
  await expect(counter).toContainText('2 / 4');
  await reader.locator('[data-part="acquisition"]').click();
  await expect(counter).toContainText('1 / 8');
  await expect(previous(reader)).toBeDisabled();
  await expect(picture).toHaveAttribute('aria-label', /annular diameter/);
  await next(reader).click();
  await expect(counter).toContainText('2 / 8');
  await measurement.click();
  await expect(counter).toContainText('1 / 4');
  await expect(previous(reader)).toBeDisabled();
  await expect(picture).toHaveAttribute('aria-label', /Volume and fraction/);
  await next(reader).click();
  await reader.locator('[data-open-method]').click();
  const signal = page.locator('[data-signal][data-vf-active]');
  await expect(signal.locator('.vf-title small')).toHaveText('2 / 4');
  await expect(signal.locator('.vf-trace svg')).toHaveAttribute('aria-label', /Mitral annular VTI/);
});

test('Atlas jumps start at the first destination illustration in both directions', async ({ page }) => {
  await page.goto('measurement-atlas/mr-volume/');
  const art = page.locator('[data-acquisition][data-vf-active]');
  const signal = page.locator('[data-signal][data-vf-active]');
  await next(signal).click();
  await expect(art.locator('.vf-title small')).toHaveText('2 / 8');
  await page.locator('button[data-jump-part="acquisition"]').click();
  await expect(art.locator('.vf-title small')).toHaveText('1 / 8');
  await expect(art.locator('.vf-title h3')).toContainText('annular diameter');
  await expect(previous(art)).toBeDisabled();
  await next(art).click();
  await expect(signal.locator('.vf-title small')).toHaveText('2 / 4');
  await page.locator('button[data-jump-part="signal"]').click();
  await expect(signal.locator('.vf-title small')).toHaveText('1 / 4');
  await expect(signal.locator('.vf-trace svg')).toHaveAttribute('aria-label', /Volume and fraction/);
  await expect(previous(signal)).toBeDisabled();
});

test('eight views and four measurements stop at their boundaries, including repeated key presses', async ({ page }) => {
  await page.goto('measurement-atlas/mr-volume/');
  const art = page.locator('[data-acquisition][data-vf-active]');
  const signal = page.locator('[data-signal][data-vf-active]');
  const count = (slot: Locator) => slot.locator('.vf-title small');
  await expect(previous(art)).toBeDisabled();
  await previous(art).press('ArrowLeft');
  await expect(count(art)).toHaveText('1 / 8');
  for (let i = 2; i <= 8; i++) {
    await next(art).click();
    await expect(count(art)).toHaveText(String(i) + ' / 8');
    await expect(previous(art)).toBeEnabled();
  }
  await expect(next(art)).toBeDisabled();
  await next(art).press('ArrowRight');
  await next(art).press('Enter');
  await expect(count(art)).toHaveText('8 / 8');
  await expect(count(signal)).toHaveText('4 / 4');
  await expect(next(signal)).toBeDisabled();
  for (let i = 3; i >= 1; i--) {
    await previous(signal).click();
    await expect(count(signal)).toHaveText(String(i) + ' / 4');
    await expect(next(signal)).toBeEnabled();
  }
  await expect(previous(signal)).toBeDisabled();
  await previous(signal).press('Space');
  await expect(count(signal)).toHaveText('1 / 4');
});
