// Local-only browser smoke. Supply a Playwright-compatible Chromium binary
// if the pinned download is unavailable; this does not replace full CI.
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { chromium } from 'playwright';
import { FAC_ROUTE, FAC_ROW, FAC_ATLAS } from '../code/real-targets.mjs';
import { requireFixture, chromiumExecutable, regularFile } from '../code/local-paths.mjs';
import { staticSnapshot, serveStatic, closedHeaders } from '../code/static-fixture.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = requireFixture();
const record = JSON.parse(readFileSync(regularFile(root, 'stage-record.json'), 'utf8'));
assert.equal(record.simulation, true);
const files = staticSnapshot(join(root, 'staging-only'), record.manifest.digest);
const server = createServer((req, res) => {
  try {
    serveStatic(files, req, res);
  } catch {
    if (!res.headersSent) res.writeHead(400, closedHeaders);
    res.end();
  }
});
await new Promise((ok, fail) => {
  server.once('error', fail);
  server.listen(0, '127.0.0.1', ok);
});
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
try {
  browser = await chromium.launch({
    executablePath: chromiumExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  process.stdout.write('Browser: ' + browser.version() + '\n');
  for (const viewport of [
    { width: 1366, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const blocked = [];
    const context = await browser.newContext({ viewport, serviceWorkers: 'allow' });
    try {
      await context.route('**/*', (route) => {
        const req = route.request();
        if (req.url().startsWith(origin + '/') && ['GET', 'HEAD'].includes(req.method())) return route.continue();
        blocked.push({ method: req.method(), url: req.url() });
        return route.abort();
      });
      const page = await context.newPage();
      await page.goto(origin + '/');
      assert.match(await page.locator('[data-valvia-stage]').innerText(), /Valvia Staging · dry-rc1/);
      assert.equal(await page.locator('[data-insights]').count(), 0);
      assert.equal(
        await page.evaluate(async () =>
          navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
        ),
        0,
      );
      assert.equal(
        await page.evaluate(async () =>
          globalThis.caches === undefined ? 0 : (await globalThis.caches.keys()).length,
        ),
        0,
      );
      await page.goto(origin + '/privacy/');
      assert.equal(await page.locator('[data-offline-enable]').count(), 0);
      assert.equal(await page.locator('[data-offline-disable]').count(), 0);
      assert.equal(await page.locator('a[href^="mailto:"]').count(), 0);
      await page.goto(origin + '/about/');
      assert.equal(await page.locator('#team').innerText(), 'The people behind Valvia.');
      await page.goto(origin + FAC_ROUTE + '#' + FAC_ROW);
      const ref = page.locator('#' + FAC_ROW + ' a[data-method-guides]');
      await ref.click();
      const reader = page.locator('.method-reader:visible');
      await reader.waitFor();
      await reader.locator('.ig-caption').waitFor();
      assert.match(await reader.locator('.ig-caption').innerText(), /end-diastole/i);
      const next = reader.locator('[data-page-step="next"]');
      await next.click();
      assert.match(await reader.locator('.ig-caption').innerText(), /end-systole/i);
      assert.equal(await next.getAttribute('aria-disabled'), 'true');
      const target = await reader.locator('[data-open-method]').getAttribute('href');
      assert.match(target, /view=2/);
      await reader.locator('[data-open-method]').click();
      await page.waitForURL('**' + FAC_ATLAS + '?**');
      const atlas = page.locator('[data-acquisition] .ig-caption');
      await atlas.waitFor();
      assert.match(await atlas.innerText(), /end-systole/i);
      // The exact contextual return should preserve the anchored row.
      await page.getByRole('link', { name: 'Return to reference', exact: true }).click();
      await page.waitForURL('**' + FAC_ROUTE + '#' + FAC_ROW);
      assert.equal(await ref.count(), 1);
      assert.equal(await page.locator('[data-valvia-stage]').count(), 1);
      assert.equal(
        await page.evaluate(async () =>
          navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
        ),
        0,
      );
      assert.equal(
        await page.evaluate(async () =>
          globalThis.caches === undefined ? 0 : (await globalThis.caches.keys()).length,
        ),
        0,
      );
      assert.deepEqual(blocked, [], 'Unexpected external or submission request');
      // no-store and no worker: the already displayed document is not a cache.
      // Block network before a new navigation rather than claiming current pixels vanish.
      await context.setOffline(true);
      await assert.rejects(page.goto(origin + '/about/', { timeout: 10000 }));
      process.stdout.write(
        JSON.stringify({
          viewport,
          result: 'PASS',
          offlineNewNavigation: 'blocked',
          externalRequests: blocked.length,
        }) + '\n',
      );
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  server.close();
}
