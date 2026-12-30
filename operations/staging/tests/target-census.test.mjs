import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { targetCensus } from '../code/target-census.mjs';
import { targetDigest, fileManifest } from '../code/manifest.mjs';
import { digest } from '../code/release.mjs';
import { Ledger } from '../code/ledger.mjs';
import { compareTargetCensuses } from '../code/compare-target-censuses.mjs';

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'valvia-census-test-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, 'stage');
  const source = join(temp, 'source');
  function put(dir, path, value) {
    const file = join(dir, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
  }
  for (const [path, content] of [
    ['site/renderer.ts', 'renderer'],
    ['site/pages/about.astro', 'About'],
    ['core/a.ts', 'core'],
    ['pipeline/a.ts', 'pipeline'],
    ['schema/a.json', '{}'],
    ['package-lock.json', '{}'],
    ['astro.config.mjs', 'config'],
    ['content/parameters/p.yaml', 'id: p'],
    ['content/sources/s.yaml', 'id: s'],
    ['content/prosthetics/p.yaml', 'id: p'],
    ['content/topics/a.yaml', 'slug: a\nblocks: []'],
    ['content/topics/b.yaml', 'slug: b\nblocks: []'],
    ['release/tte-atlas/data/entries/M01.json', '{}'],
  ])
    put(source, path, content);
  const marker = (id, body) => '<aside data-valvia-stage="' + id + '"></aside><main>' + body + '</main>';
  const context = { parameter: 'p', slot: 'acquisition', view: 0, code: 'M01', id: 'm01-p', label: 'Synthetic' };
  const entry = {
    code: 'M01',
    art: [{ id: 'frame-a', frame: '03A', use: 'alias-a', marks: 'overlay', labels: 'label' }],
    panels: [{ id: 'panel-a', plot: 'synthetic' }],
  };
  const payload = JSON.stringify({ entry, images: { 'alias-a': { uri: '/atlas-assets/a.svg', vb: '0 0 1 1' } } });
  put(root, 'atlas-assets/a.svg', '<svg/>');
  put(root, 'atlas-assets/M01.json', payload);
  const sha = digest(payload);
  const guide = {
    target: context,
    file: '/atlas-assets/M01.json',
    digest: sha,
    url: '/measurement-atlas/a/?from=a/criterion/row-a&method=m01-p',
  };
  const atlas =
    '<article data-atlas-code="M01" data-method-targets=\'' +
    JSON.stringify([context]) +
    '\'><section data-payload="/atlas-assets/M01.json" data-payload-sha="' +
    sha +
    '"></section><section data-acquire-guide>Acquisition</section><section data-measure-guide>Measurement</section></article>';
  function stage(id = 'fixture-a', about = 'Original text') {
    for (const [path, body] of [
      [
        'a/index.html',
        '<section class="block" id="criterion"><ul><li id="row-a" data-age-content="adult" data-value-category="criterion">Synthetic row <a href="/measurement-atlas/a/?from=a/criterion/row-a&amp;method=m01-p" data-method-guides=\'' +
          JSON.stringify([guide]) +
          '\'>method</a></li></ul><ol><li data-dt-node="step"><p class="dt-text" id="criterion--dt-step">Step</p></li></ol></section>',
      ],
      ['b/index.html', '<section class="block" id="about"><h2>Other</h2></section>'],
      ['about/index.html', '<article><h2 id="team">' + about + '</h2></article>'],
      ['measurement-atlas/a/index.html', atlas],
    ])
      put(root, path, marker(id, body));
    const record = {
      kind: 'private-preview',
      simulation: false,
      publicationAuthorized: false,
      published: false,
      candidate: id,
      baseline: 'a'.repeat(40),
      sourceTree: 'b'.repeat(40),
      manifest: fileManifest(root),
    };
    return { root, record, source };
  }
  return { root, source, put, stage, context, guide };
}

test('exact graph binds row, algorithm node, frame alias, instructions, method and guide', (t) => {
  const f = fixture(t);
  const input = f.stage();
  const a = targetCensus(input),
    b = targetCensus(input);
  assert.deepEqual(a, b);
  assert.equal(a.publicationEligible, false);
  assert.equal(a.independentScopeVerified, false);
  assert.equal(a.pages, 4);
  assert.equal(a.counts['reference-row'], 1);
  assert.equal(a.counts['algorithm-node'], 1);
  assert.equal(a.counts['atlas-frame'], 1);
  assert.equal(a.counts['atlas-instruction'], 2);
  assert.equal(a.counts['atlas-method'], 1);
  assert.equal(a.counts['reference-guide'], 1);
  const byKind = (kind) => a.targets.find((x) => x.kind === kind);
  assert.ok(byKind('reference-guide').dependsOn.includes(byKind('atlas-method').id));
  assert.ok(byKind('atlas-method').dependsOn.includes(byKind('atlas-frame').id));
  assert.ok(byKind('reference-row').dependsOn.includes(byKind('reference-guide').id));
  assert.equal(byKind('algorithm-node').node, 'step');
  assert.equal(byKind('algorithm-node').block, 'criterion');
  assert.equal(byKind('atlas-frame').anchor, 'frame-a');
});

test('tampered stage, mismatched contextual destination, missing image and mixed candidate fail closed', (t) => {
  const f = fixture(t);
  const input = f.stage();
  f.put(f.root, 'atlas-assets/a.svg', '<svg>tampered</svg>');
  assert.throws(() => targetCensus(input), /candidate tree digest mismatch/);
  const fresh = f.stage();
  f.put(f.root, 'a/index.html', '<aside data-valvia-stage="other"></aside><main>Other</main>');
  fresh.record.manifest = fileManifest(f.root);
  assert.throws(() => targetCensus(fresh), /mixed candidate marker/);
  const again = f.stage();
  f.guide.target = { ...f.context, label: 'wrong context' };
  assert.throws(() => targetCensus(f.stage()), /method destination mismatch/);
  f.guide.target = f.context;
  f.put(
    f.root,
    'atlas-assets/M01.json',
    JSON.stringify({ entry: { code: 'M01', art: [{ id: 'no-image', frame: 'none' }] }, images: {} }),
  );
  again.record.manifest = fileManifest(f.root);
  assert.throws(() => targetCensus(again), /Atlas payload digest mismatch/);
});

test('real structural graph fits ledger; candidate marker changes preserve unaffected approvals, changed evidence reopens dependent row', (t) => {
  const f = fixture(t);
  const a = targetCensus(f.stage());
  const ledger = new Ledger();
  t.after(() => ledger.close());
  const engineer = { id: 'fixture-engineer', role: 'engineer' };
  const reviewer = { id: 'fixture-reviewer', role: 'reviewer' };
  const row = a.targets.find((x) => x.kind === 'reference-row');
  const page = a.targets.find((x) => x.kind === 'page' && x.route === '/b/');
  const required = a.targets.filter((x) => x.required).map((x) => x.id);
  ledger.register({ id: 'fixture-a', previous: null, targets: a.targets }, engineer);
  ledger.decide('fixture-a', row.id, 0, 'approved', reviewer, '');
  ledger.decide('fixture-a', page.id, 0, 'approved', reviewer, '');
  f.put(f.source, 'content/topics/a.yaml', 'slug: a\nblocks: [changed]');
  const b = targetCensus(f.stage('fixture-b'));
  assert.equal(row.id, b.targets.find((x) => x.kind === 'reference-row').id);
  ledger.register({ id: 'fixture-b', previous: 'fixture-a', targets: b.targets }, engineer);
  const summary = ledger.summary('fixture-b', required);
  assert.equal(summary.targets.find((x) => x.id === row.id).status, 'pending');
  assert.equal(summary.targets.find((x) => x.id === page.id).status, 'approved');
  assert.equal(summary.ready, false);
  assert.ok(targetDigest('manifest', { targets: b.targets }).length === 64);
});

test('copy-only About candidate proposes just its heading and page, never a publish permission', (t) => {
  const f = fixture(t);
  const a = targetCensus(f.stage());
  f.put(f.source, 'site/pages/about.astro', 'Corrected copy');
  const b = targetCensus(f.stage('fixture-copy', 'Corrected text'));
  const scope = compareTargetCensuses(a, b);
  const proposed = b.targets.filter((t) => scope.proposedRequired.includes(t.id));
  assert.deepEqual(proposed.map((t) => [t.kind, t.route]).sort(), [
    ['heading', '/about/'],
    ['page', '/about/'],
  ]);
  assert.equal(scope.removed.length, 0);
  assert.equal(scope.publicationEligible, false);
  assert.equal(scope.independentScopeVerified, false);
});
test('source changes propagate through dependent targets and removals require explicit disposition', (t) => {
  const f = fixture(t);
  const a = targetCensus(f.stage());
  f.put(f.source, 'content/topics/a.yaml', 'slug: a\nblocks: [changed]');
  const b = targetCensus(f.stage('fixture-new'));
  const scope = compareTargetCensuses(a, b);
  const row = b.targets.find((t) => t.kind === 'reference-row');
  const other = b.targets.find((t) => t.kind === 'page' && t.route === '/b/');
  assert.ok(scope.propagated.includes(row.id));
  assert.ok(scope.proposedRequired.includes(row.id));
  assert.ok(scope.unchanged.includes(other.id));
  const missing = { ...b, targets: b.targets.filter((t) => t.id !== other.id) };
  missing.graphDigest = targetDigest('target-census', { entries: missing.targets });
  const result = compareTargetCensuses(a, missing);
  assert.deepEqual(result.missingTargetsRequireDisposition, [other.id]);
  assert.equal(result.publicationEligible, false);
  assert.throws(() => compareTargetCensuses(a, { ...missing, graphDigest: '0'.repeat(64) }), /altered target census/);
  const broken = structuredClone(b);
  broken.targets[0].dependsOn = ['missing-dependency'];
  broken.graphDigest = targetDigest('target-census', { entries: broken.targets });
  assert.throws(() => compareTargetCensuses(a, broken), /missing dependency/);
});
