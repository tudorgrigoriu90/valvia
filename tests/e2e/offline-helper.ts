import { expect, test, type Page } from '@playwright/test';

/** Exercise the real user choice. Reusing the same tab gives it the requested worker. */
export async function downloadOffline(page: Page): Promise<void> {
  test.setTimeout(150_000);
  await page.goto('privacy/');
  await page.locator('[data-offline-enable]').click({ timeout: 15000 });
  await expect(page.locator('[data-offline-status]')).toContainText('Your offline copy is installed', {
    timeout: 95000,
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null, undefined, { timeout: 30000 });
}
