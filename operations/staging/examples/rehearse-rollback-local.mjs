// Local-only A -> synthetic B -> archived A browser drill. The input must be
// an independently verified extracted public archive. Never writes to it,
// never uses a real collector or sends consent/clinical data, no publication.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { chromium } from 'playwright';
import { verifyManifest } from '../code/manifest.mjs';
import { regularFile } from '../code/local-paths.mjs';

const [directory, expected] = process.argv.slice(2);
assert.ok(
  directory && /^[a-f0-9]{64}$/.test(expected ?? ''),
  'verified archive directory and exact tree hash required',
);
const root = resolve(directory);
const manifest = verifyManifest(root, expected);
// Read and verify every file before binding the loopback socket. An HTTP
// request can only select an in-memory entry from this exact manifest; it
// cannot name a filesystem path or trigger any further file reads.
const snapshot = new Map();
function remember(url, record) {
  assert.ok(!snapshot.has(url), 'ambiguous snapshot route');
  snapshot.set(url, record);
}
for (const file of manifest.files) {
  const data = readFileSync(regularFile(root, file.path));
  assert.equal(data.length, file.bytes, 'snapshot file size changed');
  assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256, 'snapshot file digest changed');
  const url = '/' + file.path,
    record = { data, extension: extname(file.path) };
  remember(url, record);
  if (url.endsWith('/index.html')) remember(url.slice(0, -'index.html'.length), record);
}
const sw = snapshot.get('/sw.js').data.toString('utf8');
const version = /const VERSION = "([a-f0-9]{12})";/.exec(sw)?.[1];
assert.ok(version, 'unexpected worker format');
const syntheticVersion = createHash('sha256')
  .update(expected + ':synthetic-local-rollback-test')
  .digest('hex')
  .slice(0, 12);
assert.notEqual(syntheticVersion, version);
const home = snapshot.get('/').data.toString('utf8');
const changedHome = home.replace('<html ', '<html data-rollback-fixture="synthetic-b" ');
assert.notEqual(changedHome, home);
const changedSw = sw.replace(`const VERSION = "${version}";`, `const VERSION = "${syntheticVersion}";`);
const contentType = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.xml': 'application/xml',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};
let phase = 'A';
function responseData(pathname, entry) {
  if (phase === 'B') {
    if (pathname === '/' || pathname === '/index.html') return changedHome;
    if (pathname === '/sw.js') return changedSw;
  }
  return entry.data;
}
const server = createServer((req, res) => {
  try {
    assert.ok(req.method === 'GET' || req.method === 'HEAD');
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    const entry = snapshot.get(pathname);
    assert.ok(entry, 'route outside the exact verified snapshot');
    res.writeHead(200, {
      'Content-Type': contentType[entry.extension] ?? 'application/octet-stream',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    res.end(req.method === 'HEAD' ? undefined : responseData(pathname, entry));
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});
async function until(label, fn, ms = 120000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try {
      if (await fn()) return;
    } catch {
      /* worker activation can navigate a tab */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('timed out: ' + label);
}
const cacheFor = (v) => 'valvia-offline:/:' + v;
async function onlyCache(page, v) {
  await until('worker activation ' + v, () =>
    page.evaluate(async (wanted) => {
      const names = (await globalThis.caches.keys()).filter((name) => name.startsWith('valvia-offline:/:'));
      return (
        names.length === 1 &&
        names[0] === wanted &&
        !!navigator.serviceWorker.controller &&
        !!(await globalThis.caches.match('/', { cacheName: wanted }))
      );
    }, cacheFor(v)),
  );
}
async function marker(page, expectedMarker) {
  await until(
    'expected synthetic marker ' + expectedMarker,
    async () => (await page.locator('html').getAttribute('data-rollback-fixture')) === expectedMarker,
  );
}
async function declineIfShown(page) {
  const no = page.locator('[data-ins-no]');
  if ((await no.count()) && (await no.isVisible()) && (await no.isEnabled())) await no.click();
}
let browser;
const external = [];
try {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  for (const path of [
    '/../.git/config',
    '/%2e%2e/%2e%2e/etc/passwd',
    '/%2e%2e%2farchive.zip',
    '/nonexistent-rehearsal-file',
    '/%00',
  ]) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 404, 'unlisted route must be denied');
  }
  browser = await chromium.launch({
    executablePath: process.env.VALVIA_REHEARSAL_CHROMIUM || undefined,
    args: [
      '--no-proxy-server',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--disable-background-networking',
    ],
  });
  async function isolatedContext() {
    const context = await browser.newContext();
    context.on('request', (request) => {
      const u = new URL(request.url());
      if (['http:', 'https:'].includes(u.protocol) && u.origin !== origin) external.push(u.origin);
    });
    await context.route('**/*', async (route) =>
      new URL(route.request().url()).origin === origin ? route.continue() : route.abort(),
    );
    return context;
  }
  const context = await isolatedContext(),
    page = await context.newPage();
  await page.goto(origin + '/');
  await marker(page, null);
  assert.equal(await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), false);
  await page.goto(origin + '/privacy/');
  await declineIfShown(page);
  await page.locator('[data-offline-enable]').click({ timeout: 15000 });
  await onlyCache(page, version);
  phase = 'B';
  await page.goto(origin + '/');
  await marker(page, 'synthetic-b');
  await onlyCache(page, syntheticVersion);
  await context.setOffline(true);
  await page.goto(origin + '/');
  await marker(page, 'synthetic-b');
  phase = 'A'; // change origin while the reader is offline with B installed
  await context.setOffline(false);
  await page.goto(origin + '/');
  await marker(page, null);
  await onlyCache(page, version);
  await context.setOffline(true);
  await page.goto(origin + '/');
  await marker(page, null);
  await page.getByRole('combobox', { name: 'Search' }).fill('TAPSE');
  await page.getByRole('search').getByRole('link').first().waitFor({ state: 'visible', timeout: 30000 });
  await context.setOffline(false);
  await context.close();
  const fresh = await isolatedContext(),
    freshPage = await fresh.newPage();
  await freshPage.goto(origin + '/');
  await marker(freshPage, null);
  assert.equal(await freshPage.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())), false);
  await fresh.close();
  assert.deepEqual(external, [], 'no external browser request allowed');
  assert.equal(verifyManifest(root, expected).digest, manifest.digest, 'original archive tree changed');
  process.stdout.write(
    JSON.stringify({
      simulation: true,
      publicationEligible: false,
      tree: manifest.digest,
      files: manifest.files.length,
      originalWorker: version,
      syntheticWorker: syntheticVersion,
      updatedInstalledCopy: true,
      offlineSearch: true,
      freshReader: true,
      external: external.length,
    }),
  );
} finally {
  await browser?.close();
  await new Promise((r) => server.close(r));
}
