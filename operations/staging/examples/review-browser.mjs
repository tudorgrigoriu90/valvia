// End-to-end local fixture: reviewer actions via UI, not direct ledger calls.
// Only synthetic credentials and synthetic notes; cannot publish.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireFixture, chromiumExecutable, regularFile } from '../code/local-paths.mjs';
import { chromium } from 'playwright';
import { Desk } from '../code/desk.mjs';
import { addReviewShell, reviewFixture } from '../code/review-fixture.mjs';
import { realTargets, FAC_ROUTE, FAC_ROW } from '../code/real-targets.mjs';

const root = requireFixture();
const record = JSON.parse(readFileSync(regularFile(root, 'stage-record.json'), 'utf8'));
assert.equal(record.simulation, true);
const directory = mkdtempSync(join(root, 'review-browser-'));
const stage = join(directory, 'staging-ui');
const manifest = addReviewShell(join(root, 'staging-only'), stage, record.candidate);
const targets = realTargets(stage, join(root, 'build-source'));
const privateRoot = join(directory, 'private');
mkdirSync(privateRoot, { mode: 0o700 });
const desk = new Desk(join(privateRoot, 'fixture.sqlite'));
const engineer = { id: 'demo-engineer', role: 'engineer' };
desk.register(
  {
    release: 'review-ui-fixture',
    build: {
      id: record.candidate,
      revision: record.baseline,
      stage: manifest.digest,
      artifact: record.cleanBuild,
      paths: ['site/pages/about.astro'],
      impact: 'copy',
      verifiedCopy: true,
      required: targets.map((t) => t.id),
      fixtureOnly: true,
    },
    targets,
    previous: null,
    version: 0,
  },
  engineer,
);
const server = await reviewFixture({ root: stage, desk, simulation: true });
let browser;
try {
  browser = await chromium.launch({
    executablePath: chromiumExecutable(),
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const anonymous = await browser.newContext();
  for (const path of ['/', '/atlas-assets/M04.json', '/stage-review.mjs', '/_review/current', '/404.html']) {
    const response = await anonymous.request.get(server.origin + path);
    assert.equal(response.status(), 401);
  }
  await anonymous.close();
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  await context.addCookies([server.cookie]);
  const external = [];
  await context.route('**/*', (route) => {
    if (
      route
        .request()
        .url()
        .startsWith(server.origin + '/')
    )
      return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  const page = await context.newPage();
  const initial = await context.request.get(server.origin + '/_review/current');
  assert.equal(initial.headers()['cache-control'], 'no-store');
  assert.equal(initial.headers()['x-robots-tag'], 'noindex, nofollow');
  const stale = await initial.json();
  const bad = { candidate: stale.candidate, target: 'about.spelling', version: 0, action: 'approved', note: '' };
  assert.equal((await context.request.post(server.origin + '/_review/decisions', { data: bad })).status(), 403);
  await page.goto(server.origin + '/about/');
  await page.getByRole('button', { name: 'Review mode', exact: true }).click();
  await page.locator('[data-stage-review-target="about.spelling"]').click();
  await page.getByRole('button', { name: 'Approve', exact: true }).click();
  await page.getByText('About team heading — approved', { exact: false }).waitFor();
  assert.equal(desk.current().review.targets.find((t) => t.id === 'about.spelling').status, 'approved');
  assert.equal(
    (
      await context.request.post(server.origin + '/_review/decisions', {
        headers: { origin: server.origin, 'X-Review-CSRF': stale.csrf },
        data: bad,
      })
    ).status(),
    409,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(server.origin + FAC_ROUTE + '#' + FAC_ROW);
  await page.getByRole('button', { name: 'Review mode', exact: true }).click();
  await page.locator('[data-stage-review-target="reference.fac.link"]').click();
  await page.getByLabel('Synthetic review note').fill('Synthetic issue only; no real defect asserted.');
  await page.getByRole('button', { name: 'Request changes', exact: true }).click();
  await page.getByText('FAC Reference row — changes', { exact: false }).waitFor();
  assert.equal(desk.current().lane, 'full');
  assert.equal(desk.current().canRelease, false);
  await page.reload();
  await page.getByRole('button', { name: 'Review mode', exact: true }).click();
  await page.getByText('FAC Reference row — changes', { exact: false }).waitFor();
  assert.equal(
    await page.evaluate(async () =>
      navigator.serviceWorker ? (await navigator.serviceWorker.getRegistrations()).length : 0,
    ),
    0,
  );
  assert.equal(
    await page.evaluate(async () => (globalThis.caches === undefined ? 0 : (await globalThis.caches.keys()).length)),
    0,
  );
  server.revoke();
  for (const path of ['/', '/atlas-assets/M04.json', '/_review/current', '/404.html']) {
    assert.equal((await context.request.get(server.origin + path)).status(), 401);
  }
  await context.setOffline(true);
  await assert.rejects(page.goto(server.origin + '/about/', { timeout: 10000 }));
  assert.deepEqual(external, []);
  await context.close();
  process.stdout.write(
    JSON.stringify({
      simulation: true,
      published: false,
      siteFiles: manifest.files.length,
      results: [
        'anonymous static, API and direct asset requests denied',
        'authenticated review saves exact About decision',
        'stale and CSRF writes rejected',
        'mobile FAC request escalates to full and survives reload',
        'revoked session denied; no worker/cache or offline reopening',
        'zero external requests',
      ],
      pendingRealOAuth: true,
    }) + '\n',
  );
} finally {
  await browser?.close();
  await server.close();
  desk.close();
}
