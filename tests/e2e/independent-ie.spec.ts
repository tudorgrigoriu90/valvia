import { expect, test } from '@playwright/test';

test('V10: right-sided IE criteria do not depend on vegetation size alone', async ({ page }) => {
  await page.goto(
    'valvular-heart-disease/infective-endocarditis/endocarditis-surgical-thresholds/#right-sided-indications',
  );
  const scope = page.locator('#right-sided-indications');
  await expect(scope).toBeVisible();
  await expect(scope).toContainText(
    'acute severe TR causes RV dysfunction despite diuretic treatment (Class I, level B)',
  );
  await expect(scope).toContainText('Vegetation size is not a prerequisite');
  await expect(scope).toContainText('respiratory failure needing ventilatory support after repeated pulmonary emboli');
  await expect(scope).toContainText('>20 mm after recurrent septic pulmonary emboli');
  await expect(scope).toContainText('Concurrent infection involving left-heart structures');
  await expect(scope).toContainText('at least 1 week of appropriate antibiotics (Class IIa, level C)');
  await expect(scope).toContainText('An isolated vegetation, even >20 mm, is not itself an indication');
  await expect(page.locator('#timing')).toContainText('left-sided timing tool is not applicable');
  await expect(page.locator('#other-indications')).toContainText('Other left-sided imaging-related indications');
});
