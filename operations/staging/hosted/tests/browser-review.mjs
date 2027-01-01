// Local-only browser test against the actual immutable review-enabled preview.
// All sessions, data, review notes and TLS credentials are synthetic fixtures.
import assert from 'node:assert/strict';
import { createServer } from 'node:https';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { staticSnapshot } from '../../code/static-fixture.mjs';
import { FAC_ATLAS } from '../../code/real-targets.mjs';
import { gatewayHandler } from '../gateway.mjs';
import { chromiumExecutable } from '../../code/local-paths.mjs';
import { Sessions, cookies } from '../sessions.mjs';
import { issuer, origin } from '../google.mjs';
import { ReviewStore } from '../review-store.mjs';

const root = new URL('../../../../../.valvia-private-review-preview/', import.meta.url);
const record = JSON.parse(readFileSync(new URL('stage-record.json', root), 'utf8'));
const census = JSON.parse(readFileSync(new URL('target-census.json', root), 'utf8'));
assert.equal(record.provisionalReview, true);
assert.equal(record.publicationAuthorized, false);
assert.equal(record.publicationEligible, false);
const files = staticSnapshot(fileURLToPath(new URL('staging-only/', root)), record.manifest.digest);
const review = new ReviewStore({
  filename: ':memory:',
  census,
  expected: {
    candidate: record.candidate,
    stage: record.manifest.digest,
    revision: record.baseline,
    graph: census.graphDigest,
  },
});
const sessions = new Sessions();
const identity = { issuer, subject: 'synthetic-browser-review', email: 'synthetic-browser-review@gmail.com' };
const viewer = { issuer, subject: 'synthetic-browser-viewer', email: 'synthetic-browser-viewer@gmail.com' };
const provider = {
  authorization() {
    throw new Error('test has no real credentials');
  },
  exchange() {
    throw new Error('test has no real credentials');
  },
};
const handler = gatewayHandler({
  provider,
  files,
  sessions,
  review,
  member: (i) => {
    if (i.subject === identity.subject) return { id: i.subject, role: 'owner' };
    if (i.subject === viewer.subject) return { id: i.subject, role: 'viewer' };
    return undefined;
  },
});
const tls = new URL('../../../../../valvia-preview-browser/tls/', import.meta.url);
let testOrigin = '';
const server = createServer(
  { key: readFileSync(new URL('staging-test.key', tls)), cert: readFileSync(new URL('staging-test.crt', tls)) },
  (req, res) => {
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
testOrigin = 'https://127.0.0.1:' + server.address().port;
const executablePath = chromiumExecutable();
assert.ok(executablePath);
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
    const context = await browser.newContext({ viewport, ignoreHTTPSErrors: true });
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
      assert.equal((await page.goto(testOrigin + '/about/')).status(), 401);
      assert.equal((await context.request.get(testOrigin + '/_review/page?route=%2Fabout%2F')).status(), 401);
      const id = sessions.create(identity);
      await context.addCookies([
        { name: cookies.session, value: id, url: testOrigin, secure: true, httpOnly: true, sameSite: 'Lax' },
      ]);
      await page.goto(testOrigin + '/about/');
      await page.getByRole('button', { name: 'Review mode', exact: true }).click();
      const pane = page.locator('.stage-private-review');
      await pane.getByRole('button', { name: /heading · team · / }).click();
      await pane.locator('textarea').fill('Synthetic browser check ' + viewport.width);
      await pane.getByRole('button', { name: 'Comment', exact: true }).click();
      await pane.getByRole('status').filter({ hasText: 'Provisional review saved' }).waitFor();
      await page.reload();
      await page.getByRole('button', { name: 'Review mode', exact: true }).click();
      await pane.getByRole('button', { name: /heading · team · / }).click();
      await pane.getByText('Synthetic browser check ' + viewport.width, { exact: false }).waitFor();
      await page.goto(testOrigin + FAC_ATLAS);
      await page.locator('[data-vf-active] [data-stage-frame-id]').first().waitFor();
      const before = await page
        .locator('[data-vf-active] [data-stage-frame-id]')
        .first()
        .getAttribute('data-stage-frame-id');
      assert.ok(before);
      await page.getByRole('button', { name: 'Review mode', exact: true }).click();
      await pane
        .getByRole('button', { name: new RegExp('atlas-frame · ' + before + ' · ') })
        .first()
        .click();
      await pane.locator('textarea').fill('Synthetic stale selection');
      await page.locator('[data-acquisition] [data-page-step="next"]').first().click();
      const after = await page
        .locator('[data-vf-active] [data-stage-frame-id]')
        .first()
        .getAttribute('data-stage-frame-id');
      assert.notEqual(after, before);
      await pane.getByRole('button', { name: 'Request changes', exact: true }).click();
      await pane.getByRole('status').filter({ hasText: 'Visible context changed' }).waitFor();
      await pane.getByRole('button', { name: 'Refresh visible targets', exact: true }).click();
      await pane
        .getByRole('button', { name: new RegExp('atlas-frame · ' + after + ' · ') })
        .first()
        .click();
      await pane.locator('textarea').fill('Synthetic target-bound concern ' + viewport.width);
      await pane.getByRole('button', { name: 'Investigate', exact: true }).click();
      await pane.getByRole('status').filter({ hasText: 'blocker remains' }).waitFor();
      const viewerId = sessions.create(viewer);
      await context.addCookies([
        { name: cookies.session, value: viewerId, url: testOrigin, secure: true, httpOnly: true, sameSite: 'Lax' },
      ]);
      await page.goto(testOrigin + '/about/');
      assert.equal((await context.request.get(testOrigin + '/_review/page?route=%2Fabout%2F')).status(), 403);
      assert.equal(await page.getByRole('button', { name: 'Review mode', exact: true }).count(), 0);
      assert.deepEqual(external, []);
      process.stdout.write(
        JSON.stringify({
          viewport,
          result: 'PASS',
          exactVisibleContext: true,
          syntheticOnly: true,
          publicationEligible: false,
          externalRequests: 0,
        }) + '\n',
      );
    } finally {
      await context.close();
    }
  }
} finally {
  await browser?.close();
  await new Promise((ok) => server.close(ok));
  review.close();
}
