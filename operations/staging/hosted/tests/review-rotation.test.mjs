import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, chmodSync, rmSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { targetDigest } from '../../code/manifest.mjs';
import { ReviewStore } from '../review-store.mjs';
import { rotateReviewDatabase } from '../review-rotation.mjs';
const owner = { id: 'synthetic-owner', role: 'owner' };
const h = (s) => s.repeat(64),
  sourceTree = 'b'.repeat(40),
  revision = 'c'.repeat(40);
function target(name, digest = h('d'), dependsOn = []) {
  return {
    id: 'page:' + name,
    kind: 'page',
    route: '/' + name + '/',
    anchor: 'main',
    digest,
    required: true,
    scope: 'fixture',
    dependsOn,
  };
}
function census(candidate, stage, targets) {
  return {
    schema: 'valvia.target-census.v1',
    publicationEligible: false,
    independentScopeVerified: false,
    candidate,
    stage,
    revision,
    sourceTree,
    targets,
    graphDigest: targetDigest('target-census', { entries: targets }),
  };
}
const old = census('old-fixture', h('a'), [
  target('unchanged'),
  target('changed'),
  target('blocked'),
  target('removed'),
  target('dependent', h('e'), ['page:changed']),
]);
const next = census('new-fixture', h('b'), [
  target('unchanged'),
  target('changed', h('1')),
  target('blocked', h('2')),
  target('dependent', h('e'), ['page:changed']),
  target('new'),
]);
const expected = (c) => ({
  candidate: c.candidate,
  stage: c.stage,
  revision: c.revision,
  sourceTree: c.sourceTree,
  graph: c.graphDigest,
});
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
function event(c, id, key, action = 'reviewed', version = 0) {
  return {
    candidate: c.candidate,
    graph: c.graphDigest,
    digest: c.targets.find((t) => t.id === id).digest,
    target: id,
    key: 'synthetic-request-' + key.padStart(8, '0'),
    action,
    version,
    note: 'Synthetic review fixture only',
  };
}
function prepare(t) {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-review-rotation-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const sourceFilename = join(dir, 'legacy.sqlite'),
    destinationFilename = join(dir, 'successor.sqlite');
  const store = new ReviewStore({ filename: sourceFilename, census: old, expected: expected(old) });
  for (const [id, key, action] of [
    ['page:unchanged', '1', 'reviewed'],
    ['page:changed', '2', 'reviewed'],
    ['page:blocked', '3', 'investigate'],
    ['page:removed', '4', 'changes'],
    ['page:dependent', '5', 'reviewed'],
  ])
    store.submit(event(old, id, key, action), owner);
  store.close();
  // The original deployed schema had only the three original tables, and no
  // recorded time. Recreate exactly that predecessor shape in this fixture.
  const db = new DatabaseSync(sourceFilename);
  db.exec(
    'DROP TABLE review_event_time; DROP TABLE review_rotation; DROP TABLE review_previous_target; DROP TABLE review_rotation_blocker;',
  );
  db.close();
  return {
    sourceFilename,
    sourceSha256: sha(sourceFilename),
    destinationFilename,
    previousCensus: old,
    previousExpected: expected(old),
    candidateCensus: next,
    candidateExpected: expected(next),
  };
}
test('successor preserves historical provisional records and blocks, resets changed/dependent scope and binds exact rotation', (t) => {
  const o = prepare(t),
    result = rotateReviewDatabase(o);
  assert.equal(result.unchanged, 1);
  assert.equal(result.proposedRemoved, 1);
  assert.equal(result.publicationEligible, false);
  assert.equal(sha(o.sourceFilename), o.sourceSha256);
  assert.throws(
    () => new ReviewStore({ filename: o.destinationFilename, census: next, expected: expected(next) }),
    /rotation binding/,
  );
  const store = new ReviewStore({
    filename: o.destinationFilename,
    census: next,
    expected: expected(next),
    expectedRotation: result.rotationDigest,
  });
  assert.equal(store.page('/unchanged/', owner).targets[0].status, 'reviewed');
  assert.equal(store.page('/changed/', owner).targets[0].status, 'pending');
  assert.equal(store.page('/dependent/', owner).targets[0].status, 'pending');
  assert.equal(store.page('/blocked/', owner).targets[0].blocked, 1);
  assert.equal(store.page('/blocked/', owner).targets[0].status, 'quarantined');
  const history = store.history('page:unchanged', owner);
  assert.equal(history[0].candidate, old.candidate);
  assert.equal(history[0].recordedAt, null);
  assert.equal(store.submit(event(old, 'page:unchanged', '1'), owner).disposition, 'archived-replay');
  assert.equal(store.submit(event(old, 'page:changed', '6'), owner).disposition, 'stale');
  const late = store.submit(event(old, 'page:removed', '7', 'investigate', 1), owner);
  assert.equal(late.disposition, 'quarantined');
  assert.equal(late.blocked, true);
  store.submit(event(next, 'page:changed', '8', 'comment', 1), owner);
  assert.ok(Number.isSafeInteger(store.history('page:changed', owner)[0].recordedAt));
  store.close();
  const db = new DatabaseSync(o.destinationFilename, { readOnly: true });
  assert.equal(db.prepare('SELECT count(*) AS n FROM review_event').get().n, 7);
  assert.equal(db.prepare('SELECT count(*) AS n FROM review_rotation_blocker').get().n, 1);
  db.close();
  assert.equal(sha(o.sourceFilename), o.sourceSha256);
});
test('tampered source digest or legacy state refuses rotation without creating successor', (t) => {
  const o = prepare(t);
  assert.throws(() => rotateReviewDatabase({ ...o, sourceSha256: h('0') }), /checksum/);
  assert.equal(existsSync(o.destinationFilename), false);
  const db = new DatabaseSync(o.sourceFilename);
  db.exec("UPDATE target_state SET status='reviewed' WHERE target='page:blocked'");
  db.close();
  assert.throws(() => rotateReviewDatabase({ ...o, sourceSha256: sha(o.sourceFilename) }), /state does not match/);
  assert.equal(existsSync(o.destinationFilename), false);
});
