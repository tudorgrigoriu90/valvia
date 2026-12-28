import { downloadOffline } from './offline-helper';
import { test, expect } from '@playwright/test';
import { approvedAtlas } from '../../site/lib/tte-atlas';
const ms = 'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/rheumatic-ms-severity-grading/';
const ar = 'valvular-heart-disease/aortic-valve-disease/aortic-regurgitation/aortic-regurgitation-severity-grading/';
const af = 'diastolic-function-and-filling-pressures/diastolic-special-populations/';
test.skip(!approvedAtlas(), 'Only the approved TTE reader is available in production');

test('PHT and mean gradient select different tracings with a shared colour-guided acquisition', async ({ page }) => {
  await page.goto(ms + '#p-pressure-half-time');
  const dialog = page.locator('.method-reader');
  const pht = page.locator('#p-pressure-half-time .method-link');
  await pht.click();
  await expect(dialog.locator('h2')).toHaveText('Mitral pressure half-time');
  await expect(dialog.locator('[data-reading]')).toContainText('PHT 154 ms');
  await dialog.getByRole('button', { name: 'Acquisition' }).click();
  await expect(dialog.locator('[data-picture] svg').first()).toHaveAttribute('aria-label', /Mitral inflow/);
  await dialog.getByRole('button', { name: 'PHT slope' }).click();
  await dialog.locator('[data-enlarge]').click();
  await expect(dialog.locator('[data-enlarge]')).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(pht).toBeFocused();
  const link = page.locator('#p-mitral-mean-gradient .method-link');
  await link.click();
  await expect(dialog.locator('[data-reading]')).toContainText('8.3 mmHg');
  await dialog.locator('[data-open-method]').click();
  await expect(page).toHaveURL(/method=mitral-mean-gradient/);
  await expect(page.locator('[data-signal][data-vf-active] .vf-value')).toContainText('8.3 mmHg');
  await expect(page.locator('[data-measure-guide]')).not.toContainText('PHT', { useInnerText: true });
  await page.locator('[data-focus-header] a[data-return-reference]').click();
  await expect(link).toBeFocused();
  await expect(dialog).toHaveCount(0);
});

test('AR width selects the width overlay before and after the Atlas jump', async ({ page }) => {
  await page.goto(ar + '#p-ar-jet-width-to-lvot-width');
  const link = page.locator('#p-ar-jet-width-to-lvot-width .method-link');
  await link.click();
  const frame = page.locator('.method-reader [data-picture] svg').first();
  await expect(frame).toHaveAttribute('aria-label', /PLAX — jet and LVOT/);
  await page.locator('[data-open-method]').click();
  await expect(page.locator('[data-acquisition][data-vf-active] .vf-window')).toHaveCount(1);
  await expect(page.locator('[data-acquisition] .vf-window svg').first()).toHaveAttribute(
    'aria-label',
    /PLAX — jet and LVOT/,
  );
  await page.goBack();
  await expect(link).toBeFocused();
  await page.locator('#p-vena-contracta-width .method-link').click();
  await expect(frame).toHaveAttribute('aria-label', /PLAX — vena contracta/);
  await expect(page.locator('.method-reader [data-formula]')).toBeHidden();
  await page.goBack();
  await expect(page.locator('.method-reader')).toHaveCount(0);
});

test('AF opens DT directly, resets to E/A peaks after a tab switch and distinguishes IVRT', async ({ page }) => {
  await page.goto(af + '#af');
  const dt = page.locator('#af #p-mitral-e-deceleration-time .method-link');
  await dt.click();
  const reader = page.locator('.method-reader');
  await expect(reader.locator('[data-context]')).toContainText('depressed LVEF');
  const picture = reader.frameLocator('iframe');
  await expect(picture.locator('#dtE')).toBeChecked();
  await expect(picture.locator('.plot .slope')).toBeVisible();
  await expect(picture.locator('.plot .peaks').first()).toBeHidden();
  await reader.locator('[data-part="acquisition"]').click();
  await expect(picture.locator('.anatomy svg').first()).toBeVisible();
  await reader.locator('[data-part="signal"]').click();
  await expect(reader.locator('.ig-caption')).toContainText('1 / 4');
  await expect(reader.locator('[data-page-step="previous"]')).toBeDisabled();
  await expect(picture.locator('#peakEA')).toBeChecked();
  await reader.locator('[data-open-method]').click();
  const article = page.frameLocator('[data-atlas-code=M06] iframe');
  await expect(article.locator('#peakEA')).toBeChecked();
  await expect(article.locator('.plot .peaks').first()).toBeVisible();
  await expect(article.locator('.plot .slope')).toBeHidden();
  await page.locator('[data-focus-header] a[data-return-reference]').click();
  await expect(dt).toBeFocused();
  await page.locator('#af #p-ivrt .method-link').click();
  await expect(reader.locator('[data-context]')).toContainText('Sinus rhythm');
  await expect(reader.locator('[data-reading]')).toContainText('80 ms');
});

test('sPAP preserves its RAP selection and obstruction caveat', async ({ page }) => {
  await page.goto(ms + '#p-spap');
  await page.locator('#p-spap .method-link').click();
  await expect(page.locator('.method-reader [data-check]')).toContainText('obstruction');
  await page.locator('[data-part=rap]').click();
  await expect(page.locator('.method-reader [data-reading]')).toContainText('collapse');
  await page.locator('[data-open-method]').click();
  await expect(page.locator('[data-signal][data-vf-active] .vf-value')).toContainText('collapse');
});
test('failed payload never presents the previous or default tracing as the requested one', async ({ page }) => {
  await page.route('**/atlas-assets/S15.json', (r) => r.fulfill({ body: '{}' }));
  await page.goto(ms + '#p-mitral-mean-gradient');
  await page.locator('#p-mitral-mean-gradient .method-link').click();
  await expect(page.locator('.method-reader [data-status]')).toContainText('could not be loaded');
  await expect(page.locator('.method-reader svg')).toHaveCount(0);
  await page.locator('[data-open-method]').click();
  await expect(page.locator('[data-signal]')).toContainText('could not be loaded');
  await expect(page.locator('[data-signal] svg')).toHaveCount(0);
});

test.describe('fresh reader chunk', () => {
  test.use({ serviceWorkers: 'block' });
  test('measurement reader code loads on first intent and preserves the latest row during a slow load', async ({
    page,
  }) => {
    let requested = false;
    let release!: () => void;
    const paused = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/_astro/quick-guide.*.js', async (route) => {
      requested = true;
      await paused;
      await route.continue();
    });
    await page.goto(ms + '#p-pressure-half-time');
    expect(requested).toBe(false);
    const pht = page.locator('#p-pressure-half-time .method-link');
    const gradient = page.locator('#p-mitral-mean-gradient .method-link');
    try {
      await pht.click();
      await expect(pht).toHaveAttribute('aria-busy', 'true');
      await expect.poll(() => requested).toBe(true);
      await gradient.click();
      await expect(gradient).toHaveAttribute('aria-busy', 'true');
      await expect(pht).not.toHaveAttribute('aria-busy', 'true');
    } finally {
      release();
    }
    await expect(page.locator('.method-reader [data-reading]')).toContainText('8.3 mmHg');
    await expect(page.locator('.method-reader')).toHaveCount(1);
    await expect(gradient).not.toHaveAttribute('aria-busy', 'true');
    await page.keyboard.press('Escape');
    await expect(gradient).toBeFocused();
  });
});

test('an uncached reader interaction and reload restore the correct guide offline', async ({ page, context }) => {
  await downloadOffline(page);
  await page.goto(ms + '#p-pressure-half-time');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  try {
    const link = page.locator('#p-pressure-half-time .method-link');
    const reader = page.locator('.method-reader');
    await link.click();
    await expect(reader.locator('[data-reading]')).toContainText('PHT 154 ms');
    await page.reload();
    await expect(reader.locator('[data-reading]')).toContainText('PHT 154 ms');
    await reader.locator('[data-open-method]').click();
    await expect(page.locator('[data-signal][data-vf-active] .vf-value')).toContainText('PHT 154 ms');
    await page.locator('[data-focus-header] a[data-return-reference]').click();
    await expect(link).toBeFocused();
    await expect(reader).toHaveCount(0);
  } finally {
    await context.setOffline(false);
  }
});
