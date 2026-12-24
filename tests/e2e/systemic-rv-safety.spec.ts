import { expect, test } from '@playwright/test';
const route = 'congenital-heart-disease-paediatric-and-adult/transposition/';
test('withdrawn child systemic RV evidence needs a deliberate adult action', async ({ page }) => {
  for (const hash of [
    'systemic-rv',
    'p-rv-fractional-area-change',
    'p-rv-global-longitudinal-strain',
    'systemic-rv--rv-fractional-area-change--2',
    'systemic-rv--rv-global-longitudinal-strain--4',
  ]) {
    await page.goto(route + '?section=systemic-rv&age=paediatric#' + hash);
    await expect(page.locator('.anchor-recovery')).toContainText('Paediatric numerical criteria are unavailable');
    await expect(page.locator('[data-retired-adult-evidence]')).not.toHaveAttribute('open', '');
    await expect(page.locator('#systemic-rv .threshold-list')).toHaveCount(0);
    await expect(page.locator('article')).not.toContainText('worse than −14%');
  }
  await page.getByRole('button', { name: 'View adult evidence' }).click();
  await expect(page.locator('[data-retired-adult-evidence]')).toHaveAttribute('open', '');
  await expect(page).toHaveURL(/#systemic-rv-adult-evidence$/);
  await page.reload();
  await expect(page.locator('[data-retired-adult-evidence]')).toHaveAttribute('open', '');
  await page.goBack();
  await expect(page.locator('.anchor-recovery')).toContainText('Paediatric numerical criteria');
  await expect(page.locator('[data-retired-adult-evidence]')).not.toHaveAttribute('open', '');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('[data-retired-adult-evidence] .note')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.locator('.anchor-recovery').getByRole('button', { name: 'View repair anatomy' }).click();
  await expect(page).toHaveURL(/#atrial-switch-baffles$/);
  await page.goto(
    route + '?section=after-arterial-switch&age=paediatric#after-arterial-switch--branch-pa-peak-velocity--2',
  );
  await expect(page.locator('#after-arterial-switch')).toHaveAttribute('data-local-age', 'paediatric');
});

test('legacy saved child destination and no-script context never expose adult thresholds by default', async ({
  page,
  browser,
  baseURL,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'valvia.saved',
      JSON.stringify([{ id: 'topic:transposition', anchor: 'systemic-rv', age: 'paediatric' }]),
    );
  });
  await page.goto('saved/');
  await page.getByRole('link', { name: /Withdrawn evidence.*Paediatric/ }).click();
  await expect(page.locator('.anchor-recovery')).toContainText('Paediatric numerical criteria');
  await expect(page.locator('[data-retired-adult-evidence]')).not.toHaveAttribute('open', '');
  const ctx = await browser.newContext({ javaScriptEnabled: false, ...(baseURL ? { baseURL } : {}) });
  const fresh = await ctx.newPage();
  await fresh.goto(route + '?section=systemic-rv&age=paediatric#systemic-rv--rv-global-longitudinal-strain--4');
  await expect(fresh.locator('#systemic-rv .note').last()).toContainText(
    'Paediatric numerical criteria are unavailable',
  );
  await expect(fresh.locator('[data-retired-adult-evidence]')).not.toHaveAttribute('open', '');
  await ctx.close();
});
