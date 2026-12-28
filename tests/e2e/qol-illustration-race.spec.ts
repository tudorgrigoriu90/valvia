import { expect, test } from '@playwright/test';
import { approvedAtlas, atlasFigures } from '../../site/lib/tte-atlas';

// Draft builds intentionally lack the approved TTE reader; its production tests run when the release is enabled.
test.skip(!approvedAtlas(), 'These controls belong to the approved TTE reader');
test.use({ serviceWorkers: 'block' });

test('Atlas never replaces a newer acquisition or its caption with a late first anatomy', async ({ page }) => {
  const { entry, images } = atlasFigures('V23', '/');
  const first = entry.art[0];
  const later = entry.art[2];
  if (!first || !later) throw new Error('Expected the first and third acquisition illustrations');
  const firstUrl = images[first.use ?? first.frame]?.uri;
  const laterUrl = images[later.use ?? later.frame]?.uri;
  if (!firstUrl || !laterUrl) throw new Error('Expected external anatomy for both illustrations');
  expect(firstUrl).not.toBe(laterUrl);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => (release = resolve));
  let requested = false;
  let settled = false;
  await page.route('**' + firstUrl, async (route) => {
    requested = true;
    await gate;
    try {
      await route.continue();
    } catch {
      // A detached illustration may already have cancelled the old request.
    } finally {
      settled = true;
    }
  });
  const acquisition = page.locator('[data-acquisition][data-vf-active]');
  const picture = acquisition.locator('.vf-window > svg');
  const caption = acquisition.locator('.vf-title h3');
  try {
    await page.goto('measurement-atlas/mr-volume/', { waitUntil: 'domcontentloaded' });
    await expect.poll(() => requested).toBe(true);
    await expect(acquisition).toBeAttached();
    await expect(picture).toBeHidden();
    await expect(caption).toHaveText(first.title);
    await acquisition.locator('[data-page-step=next]').click();
    await acquisition.locator('[data-page-step=next]').click();
    await expect(picture).toBeVisible();
    await expect(picture.locator('image')).toHaveAttribute('xlink:href', laterUrl);
    await expect(caption).toHaveText(later.title);
    await expect(acquisition.locator('.vf-title small')).toHaveText('3 / 8');
  } finally {
    release();
  }
  await expect.poll(() => settled).toBe(true);
  await expect(picture).toBeVisible();
  await expect(picture.locator('image')).toHaveAttribute('xlink:href', laterUrl);
  await expect(caption).toHaveText(later.title);
  await expect(acquisition.locator('.vf-title small')).toHaveText('3 / 8');
});

test('inline vector acquisition stays visible without waiting for image decoding', async ({ page }) => {
  await page.route('**/atlas-assets/*.svg', (route) => route.abort());
  await page.goto('measurement-atlas/graft/');
  const picture = page.locator('[data-acquisition][data-vf-active] .vf-window > svg').first();
  await expect(picture).toBeVisible();
  await expect(picture.locator('image')).toHaveCount(0);
  await expect(picture).not.toHaveAttribute('aria-busy', 'true');
});
