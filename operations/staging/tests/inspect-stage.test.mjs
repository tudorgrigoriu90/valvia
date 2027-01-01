import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { inspectStage } from '../code/inspect-stage.mjs';

const head = '<meta name="robots" content="noindex,nofollow">';
const banner = '<aside data-valvia-stage="rc1">VALVIA STAGING · rc1</aside>';
const page = (extra = '', body = banner + '<main>Review</main>') =>
  '<!doctype html><html><head>' + head + extra + '</head><body>' + body + '</body></html>';
const redirect = (p) => page('<meta http-equiv="refresh" content="0; url=' + p + '">', '<a href="' + p + '">Moved</a>');
function tree(t, files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'valvia-stage-'));
  t.after(() => rmSync(root, { force: true, recursive: true }));
  for (const [k, v] of Object.entries(files)) {
    const path = join(root, k);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, v);
  }
  return root;
}

test('empty root, wrong path and blank page block promotion', (t) => {
  const dir = tree(t);
  for (const p of [dir, join(dir, 'absent'), tree(t, { 'index.html': '' })]) assert.equal(inspectStage(p).ok, false);
});

test('allows staging canonical, noindex frame, one local redirect and ordinary assets', (t) => {
  const dir = tree(t, {
    'index.html': page(),
    'topic/index.html': page('<link href="https://staging.valvia-echo.se/topic/" rel="canonical">'),
    'old/index.html': redirect('/topic/'),
    'atlas-assets/M01.html': page('', '<svg></svg>'),
    'robots.txt': 'User-agent: *\nDisallow: /\n',
    'client.js': 'console.log("demo");',
  });
  assert.deepEqual(inspectStage(dir), { ok: true, issues: [], issueCount: 0, files: 6, pages: 2, candidate: 'rc1' });
});

for (const [label, filename, content, expected] of [
  ['unmarked page', 'other/index.html', page('', '<main>Reader</main>'), /banner/],
  ['missing candidate', 'index.html', page().replace(' · rc1', ''), /matching candidate/],
  ['different candidate', 'other/index.html', page().replaceAll('rc1', 'rc2'), /mixed candidate/],
  ['hidden banner', 'index.html', page('', banner.replace('aside ', 'aside hidden ')), /visible/],
  ['inert fake banner', 'index.html', page('', '<template>' + banner + '</template>'), /banner/],
  ['comment banner', 'index.html', page('', '<!--' + banner + '-->'), /banner/],
  ['indexable metadata', 'index.html', page().replace('noindex', 'index'), /noindex/],
  ['indexable embedded template', 'atlas-assets/M01.html', page('', '').replace(head, ''), /noindex/],
  ['new unmarked frame', 'atlas-assets/M99.html', page('', ''), /banner/],
  ['production canonical', 'index.html', page('<link rel=canonical href="https://valvia-echo.se/">'), /canonical/],
  ['production base', 'index.html', page('<base href="https://valvia-echo.se/">'), /base tag/],
  ['production redirect', 'other/index.html', redirect('https://valvia-echo.se/'), /redirect/],
  ['missing target', 'other/index.html', redirect('/missing/'), /redirect/],
  ['flags', 'index.html', page().replace('<html>', '<html data-insights-misses="reviewed-v1">'), /attributes/],
  ['production origin', 'js/client.mjs', 'const host="https://counts.valvia-echo.se"', /production Insights/],
  ['inactive sender', 'js/stale.js', 'fetch("/v1/miss")', /submission route/],
  ['service worker file', 'sw.js', '', /worker file/],
  ['service worker registration', 'js/pwa.js', 'navigator.serviceWorker.register("offline.js")', /offline API/],
  ['cache use', 'js/offline.js', 'caches.open(key)', /offline API/],
  ['public spider instructions', 'robots.txt', 'User-agent: *\nAllow: /', /Disallow/],
  ['sitemap', 'sitemap.xml', '', /sitemap/],
  ['packed page', 'article.html.gz', '', /compressed/],
]) {
  test('rejects ' + label, (t) => {
    const r = inspectStage(tree(t, { 'index.html': page(), [filename]: content }));
    assert.equal(r.ok, false);
    assert.match(r.issues.join('\n'), expected);
  });
}

test('symlink at root or in tree is never followed', (t) => {
  const src = tree(t, { 'index.html': page() });
  const dir = tree(t, { 'index.html': page() });
  const link = join(dir, 'link');
  symlinkSync(src, link, 'dir');
  assert.match(inspectStage(dir).issues.join('\n'), /symlinks/);
  assert.match(inspectStage(link).issues.join('\n'), /symlinks/);
});
test('redirect loops are rejected', (t) => {
  const dir = tree(t, { 'index.html': page(), 'a/index.html': redirect('/b/'), 'b/index.html': redirect('/a/') });
  assert.match(inspectStage(dir).issues.join('\n'), /cycle/);
});

test('unsafe candidate IDs and passing a single page instead of a tree fail', (t) => {
  const root = tree(t, { 'index.html': page().replaceAll('rc1', 'rc/1') });
  assert.equal(inspectStage(root).ok, false);
  assert.equal(inspectStage(join(root, 'index.html')).ok, false);
});
