// Real baseline tree + real gateway routing on a test-only loopback HTTPS listener.
// A synthetic session is created directly for these browser checks only; it is
// NOT an actual Google login and cannot run as the deployed entry point.
import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { staticSnapshot } from '../../code/static-fixture.mjs';
import { FAC_ROUTE, FAC_ROW, FAC_ATLAS } from '../../code/real-targets.mjs';
import { gatewayHandler } from '../gateway.mjs';
import { chromiumExecutable } from '../../code/local-paths.mjs';
import { Sessions, cookies } from '../sessions.mjs';
import { issuer, origin } from '../google.mjs';
const root = new URL('../../../../../.valvia-private-preview/', import.meta.url);
const record = JSON.parse(readFileSync(new URL('stage-record.json', root), 'utf8'));
assert.equal(record.kind, 'private-preview');
assert.equal(record.simulation, false);
assert.equal(record.publicationAuthorized, false);
const files = staticSnapshot(fileURLToPath(new URL('staging-only/', root)), record.manifest.digest);
const sessions = new Sessions();
const identity = { issuer, subject: 'browser-test', email: 'browser-test@gmail.com' };
const provider = {
  authorization() {
    throw new Error('test has no Google credentials');
  },
  exchange() {
    throw new Error('test has no Google credentials');
  },
};
const handler = gatewayHandler({
  provider,
  member: (i) => (i.subject === identity.subject ? { id: i.subject, role: 'viewer' } : undefined),
  files,
  sessions,
});
const tls = new URL('../../../../../valvia-preview-browser/tls/', import.meta.url);
// The test listener calls the real gateway directly. No request-derived
// upstream destination, copied response headers, or network proxy is needed.
let testOrigin = '';
const server = createServer(
  { key: readFileSync(new URL('staging-test.key', tls)), cert: readFileSync(new URL('staging-test.crt', tls)) },
  (req, res) => {
    // Normalize only the test transport's trusted, fixed Host and Origin.
    req.headers.host = new URL(origin).host;
    req.headers['x-forwarded-proto'] = 'https';
    if (req.headers.origin === testOrigin) req.headers.origin = origin;
    return handler(req, res);
  },
);
await new Promise((ok, fail) => {
  server.once('error', fail);
  server.listen(0, '127.0.0.1', ok);
});
// Exact production Host/Origin checks are separately exercised in gateway.test.mjs.
testOrigin = 'https://127.0.0.1:' + server.address().port;
const executablePath = chromiumExecutable();
assert.ok(executablePath, 'The isolated browser binary must be present in the protected toolchain');
let browser;
try {
  browser = await chromium.launch({
    executablePath,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
  });
  for (const viewport of [
    { width: 1366, height: 900 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({ viewport, ignoreHTTPSErrors: true, serviceWorkers: 'allow' });
    const external = [];
    await context.route('**/*', (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(testOrigin + '/')
      )
        return r.continue();
      external.push(r.request().url());
      return r.abort();
    });
    try {
      const page = await context.newPage();
      const anonymous = await page.goto(testOrigin + '/');
      assert.equal(anonymous.status(), 401);
      assert.match(await page.locator('main').innerText(), /Sign in/);
      assert.equal((await context.request.get(testOrigin + '/atlas-assets/M04.json')).status(), 401);
      const id = sessions.create(identity);
      await context.addCookies([
        { name: cookies.session, value: id, url: testOrigin, secure: true, httpOnly: true, sameSite: 'Lax' },
      ]);
      await page.goto(testOrigin + '/');
      assert.match(await page.locator('[data-valvia-stage]').innerText(), /baseline-5f4f178f.*publication disabled/);
      assert.equal(await page.locator('[data-insights]').count(), 0);
      await page.goto(testOrigin + '/about/');
      assert.equal(await page.locator('#team').innerText(), 'The people behind Valvia');
      await page.goto(testOrigin + FAC_ROUTE + '#' + FAC_ROW);
      const ref = page.locator('#' + FAC_ROW + ' a[data-method-guides]');
      await ref.click();
      const reader = page.locator('.method-reader:visible');
      await reader.waitFor();
      await reader.locator('.ig-caption').waitFor();
      assert.match(await reader.locator('.ig-caption').innerText(), /end-diastole/i);
      await reader.locator('[data-page-step="next"]').click();
      assert.match(await reader.locator('.ig-caption').innerText(), /end-systole/i);
      await reader.locator('[data-open-method]').click();
      await page.waitForURL('**' + FAC_ATLAS + '?**');
      assert.match(await page.locator('[data-acquisition] .ig-caption').innerText(), /end-systole/i);
      await page.getByRole('link', { name: 'Return to reference', exact: true }).click();
      await page.waitForURL('**' + FAC_ROUTE + '#' + FAC_ROW);
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0);
      assert.equal(await page.evaluate(async () => (await globalThis.caches.keys()).length), 0);
      await page.getByRole('button', { name: 'Account / sign out', exact: true }).click();
      await page.waitForURL((u) => u.pathname === '/auth/session');
      const loggedOutResponse = page.waitForResponse((response) => response.url().endsWith('/auth/logout'));
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      const logoutResult = await loggedOutResponse;
      assert.equal(logoutResult.status(), 303, 'Logout POST status');
      await page.waitForURL((u) => u.pathname === '/');
      assert.match(await page.locator('main').innerText(), /Sign in/);
      assert.equal((await context.request.get(testOrigin + '/atlas-assets/M04.json')).status(), 401);
      await context.setOffline(true);
      await assert.rejects(page.goto(testOrigin + '/about/', { timeout: 10000 }));
      assert.deepEqual(external, []);
      process.stdout.write(
        JSON.stringify({
          viewport,
          result: 'PASS',
          authenticatedPreview: true,
          actualGoogleLogin: false,
          externalRequests: 0,
          offlineReopen: 'blocked',
        }) + '\n',
      );
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
}
