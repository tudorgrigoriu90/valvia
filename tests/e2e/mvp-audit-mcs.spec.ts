import { expect, test } from '@playwright/test';

const url = 'cardiomyopathies-and-heart-failure/left-ventricular-assist-devices/';

test('C09 VA ECMO surveillance and safety stay visible from the predictor anchors', async ({ page }) => {
  await page.goto(url + '#ecmo-weaning');
  await expect(page.locator('.review-banner')).toHaveCount(0);
  for (const id of ['tmcs-weaning', 'ecmo-weaning']) {
    await expect(page.locator('#' + id + ' h2')).toContainText('not clearance to wean');
    const rows = page.locator('#' + id + ' tbody tr');
    await expect(rows).toHaveCount(id === 'tmcs-weaning' ? 3 : 5);
    for (const row of await rows.all()) {
      await expect(row).toContainText('immediate mechanical-support team review');
      await expect(row).toContainText('spontaneous echo contrast');
    }
  }
  const surveillance = page.locator('#va-ecmo-surveillance');
  await expect(surveillance).toContainText('aortic root for stasis or thrombus');
  await expect(surveillance).toContainText('pericardial fluid or clot using multiple views');
  await expect(surveillance).toContainText('newly implanted left-sided prosthetic valves', { ignoreCase: true });
  await expect(surveillance).toContainText('even if a weaning predictor appears favourable');
  expect(
    await surveillance.evaluate((el) => {
      const predictors = document.querySelector('#tmcs-weaning');
      return predictors === null ? 0 : el.compareDocumentPosition(predictors);
    }),
  ).toBe(4);
});

test('C12 LVAD outflow Doppler alternative criteria retain strict comparators, method and warning', async ({
  page,
}) => {
  await page.goto(url + '#ar-on-support');
  const list = page.locator('#ar-on-support');
  await expect(list.locator('h2')).toContainText('either criterion supports at least moderate AR');
  const ratio = list.locator('tbody tr', { hasText: 'Outflow S/D ratio' });
  const acceleration = list.locator('tbody tr', { hasText: 'Outflow diastolic acceleration' });
  await expect(ratio.locator('td[data-label="Criterion"]')).toContainText('< 5.0');
  await expect(acceleration.locator('td[data-label="Criterion"]')).toContainText('> 49.0 cm/s²');
  for (const row of [ratio, acceleration]) {
    await expect(row).toContainText('single-centre data');
    await expect(row).toContainText('not a standalone grade or pump adjustment indication');
  }
  const method = page.locator('#ar-on-support-method');
  await expect(method).toContainText('within 1–1.5 cm');
  await expect(method).toContainText('ratio 5.2 with acceleration 52 cm/s² meets the acceleration criterion alone', {
    ignoreCase: true,
  });
  await expect(method).toContainText('Ratio 5.0 and acceleration 49 cm/s² meet neither strict comparison');
  await expect(method).toContainText('Neither criterion alone should direct pump adjustment');
  await expect(list).not.toContainText('unit not stored');
  await expect(page.locator('.review-banner')).toHaveCount(0);
});
