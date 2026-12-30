import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { wrapStage, replaceExactly } from '../code/build-local.mjs';
import { inspectStage } from '../code/inspect-stage.mjs';
import { fileManifest } from '../code/manifest.mjs';
import { DryPublisher } from '../code/dry-publisher.mjs';
import { Desk } from '../code/desk.mjs';
import {
  sample,
  engineer,
  reviewer,
  owner,
  event,
  approvePending,
  simulateChecks,
  authorize,
} from '../examples/rehearsal.mjs';

function local(t) {
  const root = mkdtempSync(join(tmpdir(), 'staging-local-fixture-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
function dir(root, id, body) {
  const d = join(root, id);
  mkdirSync(d);
  writeFileSync(join(d, 'index.html'), body);
  return d;
}
test('exact source substitution refuses drift or ambiguous input', () => {
  assert.equal(replaceExactly('abc', 'b', 'B'), 'aBc');
  assert.throws(() => replaceExactly('abc', 'x', 'y'));
  assert.throws(() => replaceExactly('aba', 'a', 'z'));
});
test('staging wrapper leaves clean artifact unchanged, removes offline and indexing artifacts', (t) => {
  const root = local(t),
    clean = dir(
      root,
      'clean',
      '<html><head><meta name="robots" content="index"></head><body><main>Fixture</main></body></html>',
    );
  writeFileSync(join(clean, 'sw.js'), '// synthetic worker');
  writeFileSync(join(clean, 'sitemap.xml'), '<x/>');
  writeFileSync(join(clean, 'manifest.webmanifest'), '{}');
  const before = fileManifest(clean).digest,
    stage = join(root, 'stage');
  const wrapped = wrapStage(clean, stage, 'rc1');
  assert.equal(wrapped.source, before);
  assert.equal(fileManifest(clean).digest, before);
  assert.equal(inspectStage(stage).candidate, 'rc1');
  assert.equal(wrapped.report.issueCount, 0);
  assert.match(readFileSync(join(stage, 'index.html'), 'utf8'), /Valvia Staging · rc1/);
  assert.throws(() => wrapStage(clean, join(clean, 'stage'), 'rc1'), /destination/);
  assert.throws(() => wrapStage(clean, stage, 'rc1'), /destination/);
});
test('late discovery cancels an already queued exact local fixture, and stale claims cannot be reused', (t) => {
  const root = local(t),
    known = dir(root, 'known', 'known'),
    current = dir(root, 'rc1', 'candidate');
  const p = new DryPublisher(root);
  p.add('known', known, fileManifest(known).digest);
  p.add('rc1', current, fileManifest(current).digest);
  p.seed('known');
  const s = sample(1);
  s.build.artifact = fileManifest(current).digest;
  const d = new Desk();
  t.after(() => d.close());
  d.register({ ...s, previous: null, version: 0 }, engineer);
  approvePending(d);
  simulateChecks(d);
  authorize(d);
  const c = p.queue(d);
  event(d, { type: 'finding', key: 'test-incident', level: 'serious', note: 'Synthetic issue.' }, reviewer);
  assert.throws(() => p.dispatch(d, c), /blocked before dispatch/);
  assert.throws(() => p.dispatch(d, c), /consumed claim/);
  assert.equal(p.active().id, 'known');
});
test('tampered frozen artifact cannot dispatch or rollback; synthetic rollback requires owner and revokes approval', (t) => {
  const root = local(t),
    known = dir(root, 'known', 'known'),
    current = dir(root, 'rc1', 'candidate');
  const p = new DryPublisher(root);
  const old = fileManifest(known).digest;
  p.add('known', known, old);
  p.add('rc1', current, fileManifest(current).digest);
  p.seed('known');
  const s = sample(1);
  s.build.artifact = fileManifest(current).digest;
  const d = new Desk();
  t.after(() => d.close());
  d.register({ ...s, previous: null, version: 0 }, engineer);
  approvePending(d);
  simulateChecks(d);
  authorize(d);
  const c = p.queue(d);
  writeFileSync(join(current, 'index.html'), 'tampered');
  assert.throws(() => p.dispatch(d, c), /changed/);
  assert.equal(p.active().id, 'known');
  writeFileSync(join(current, 'index.html'), 'candidate');
  p.dispatch(d, p.queue(d));
  assert.equal(p.active().id, 'rc1');
  assert.throws(
    () => p.rollback(d, { id: 'known', expectedCurrent: 'rc1', exactDigest: old, actor: reviewer, simulation: true }),
    /owner/,
  );
  writeFileSync(join(known, 'index.html'), 'tampered');
  assert.throws(
    () => p.rollback(d, { id: 'known', expectedCurrent: 'rc1', exactDigest: old, actor: owner, simulation: true }),
    /changed/,
  );
  writeFileSync(join(known, 'index.html'), 'known');
  p.rollback(d, { id: 'known', expectedCurrent: 'rc1', exactDigest: old, actor: owner, simulation: true });
  assert.equal(p.active().id, 'known');
  assert.equal(d.current().canRelease, false);
  assert.throws(() => p.queue(d), /No exact owner clearance/);
});

import { staticSnapshot, lookupStatic } from '../code/static-fixture.mjs';
test('untrusted request paths can only select pre-verified static snapshot entries', (t) => {
  const root = local(t),
    clean = dir(root, 'safe', 'fixture');
  const snapshot = staticSnapshot(clean, fileManifest(clean).digest);
  for (const unsafe of [
    '../index.html',
    '/../index.html',
    '/%2e%2e/index.html',
    '/%2findex.html',
    '/a%5c..%5cindex.html',
    '//other/index.html',
    '/missing',
  ]) {
    assert.equal(lookupStatic(snapshot, unsafe), undefined);
  }
  assert.equal(lookupStatic(snapshot, '/?v=1').bytes.toString(), 'fixture');
});
