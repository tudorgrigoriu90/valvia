import { expect, test, type Page } from '@playwright/test';
import { approvedAtlas, atlasFigures } from '../../site/lib/tte-atlas';

// Draft builds intentionally lack the approved TTE reader; its production tests run when the release is enabled.
test.skip(!approvedAtlas(), 'These illustrations belong to the approved TTE reader');
test.use({ serviceWorkers: 'block' });

async function hold(page: Page, pattern: string) {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  let requested = false;
  await page.route(pattern, async (route) => {
    requested = true;
    await gate;
    await route.continue();
  });
  return { release, requested: () => requested };
}

test('a late third recording holds the complete measurement while acquisition is usable', async ({ page }) => {
  const signals = JSON.stringify(atlasFigures('D06', '/').entry.signals);
  const textures = signals.match(/\/atlas-assets\/[a-f0-9]+\.png/g);
  if (!textures?.[2]) throw new Error('Expected three E/e′ recordings');
  const last = await hold(page, '**' + textures[2]);
  const payload = await hold(page, '**/atlas-assets/D06.json');
  const measurement = page.locator('[data-signal] .vf-trace > svg');
  try {
    await page.goto('measurement-atlas/e-e-prime/', { waitUntil: 'domcontentloaded' });
    await expect.poll(last.requested).toBe(true);
    // Cover the server-rendered picture as well as the interactive replacement.
    await expect.poll(payload.requested).toBe(true);
    await expect(measurement).toBeAttached();
    await expect(measurement).toBeHidden();
    payload.release();
    await expect(page.locator('[data-acquisition][data-vf-active] .vf-window > svg')).toBeVisible();
    await expect(measurement.locator('image')).toHaveCount(3);
    await measurement.locator('image').evaluateAll(async (layers) => {
      type Recording = SVGImageElement & { decode(): Promise<void> };
      await Promise.all(layers.slice(0, 2).map((layer) => (layer as Recording).decode()));
    });
    await expect(measurement).toBeHidden();
  } finally {
    payload.release();
    last.release();
  }
  await expect(measurement).toBeVisible();
});

test('switching away from a delayed anatomy image leaves the active popup measurement intact', async ({ page }) => {
  const ms = 'valvular-heart-disease/mitral-valve-disease/mitral-stenosis/rheumatic-ms-severity-grading/';
  await page.goto(ms + '#p-pressure-half-time');
  await page.locator('#p-pressure-half-time .method-link').click();
  const reader = page.locator('.method-reader');
  const picture = reader.locator('[data-picture] > svg');
  await expect(picture).toBeVisible();
  const anatomy = await hold(page, '**/atlas-assets/*.svg');
  try {
    await reader.getByRole('button', { name: 'Acquisition' }).click();
    await expect.poll(anatomy.requested).toBe(true);
    await expect(picture).toHaveAttribute('aria-label', /Mitral inflow/);
    await expect(picture).toBeHidden();
    await reader.getByRole('button', { name: 'PHT slope' }).click();
    await expect(picture).toBeVisible();
  } finally {
    anatomy.release();
  }
  await expect(picture).toHaveAttribute('aria-label', /Pressure half-time/);
  await expect(reader.locator('[data-reading]')).toContainText('PHT 154 ms');
  await reader.getByRole('button', { name: 'Acquisition' }).click();
  await expect(picture).toBeVisible();
  await expect(picture).toHaveAttribute('aria-label', /Mitral inflow/);
});

test('failed anatomy cannot leave isolated marks or hide the valid signal', async ({ page }) => {
  await page.route('**/atlas-assets/*.svg', (route) => route.abort());
  await page.goto('measurement-atlas/e-e-prime/');
  const acquisition = page.locator('[data-acquisition][data-vf-active] .vf-window');
  await expect(acquisition.getByRole('status')).toContainText(/unavailable/i);
  await expect(acquisition.locator('svg:visible')).toHaveCount(0);
  await expect(page.locator('[data-signal][data-vf-active] .vf-trace > svg')).toBeVisible();
});
