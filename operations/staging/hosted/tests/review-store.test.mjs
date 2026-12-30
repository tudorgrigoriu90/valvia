import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, chmodSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReviewStore } from '../review-store.mjs';
import { targetDigest } from '../../code/manifest.mjs';
const actor = { id: 'synthetic-owner', role: 'owner' };
const viewer = { id: 'synthetic-viewer', role: 'viewer' };
const target = {
  id: 'page:synthetic',
  kind: 'page',
  route: '/about/',
  anchor: 'main',
  digest: 'c'.repeat(64),
  required: true,
  scope: 'test',
  dependsOn: [],
};
const census = {
  schema: 'valvia.target-census.v1',
  publicationEligible: false,
  independentScopeVerified: false,
  candidate: 'fixture-only',
  stage: 'a'.repeat(64),
  revision: 'b'.repeat(40),
  targets: [target],
  graphDigest: targetDigest('target-census', { entries: [target] }),
};
const expected = {
  candidate: census.candidate,
  stage: census.stage,
  graph: census.graphDigest,
  revision: census.revision,
};
const event = (overrides = {}) => ({
  candidate: expected.candidate,
  graph: expected.graph,
  digest: target.digest,
  target: target.id,
  version: 0,
  key: 'synthetic-request-00000001',
  note: 'Fictional review note',
  action: 'reviewed',
  ...overrides,
});
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-review-test-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filename = join(dir, 'fixture.sqlite');
  return { filename, open: () => new ReviewStore({ filename, census, expected }) };
}
test('candidate-bound, private persistent provisional review with exact request idempotency', (t) => {
  const { open, filename } = fixture(t);
  let store = open();
  assert.equal(statSync(filename).mode & 0o077, 0);
  assert.throws(() => store.page('/about/', viewer), /owner/);
  assert.throws(() => store.submit(event(), viewer), /owner/);
  assert.equal(store.page('/about/', actor).targets[0].version, 0);
  assert.equal(store.page('/unknown/', actor), undefined);
  const result = store.submit(event(), actor);
  assert.equal(result.status, 200);
  assert.equal(result.publicationEligible, false);
  assert.deepEqual(store.submit(event(), actor), result);
  assert.equal(store.submit(event({ note: 'Different note' }), actor).disposition, 'key-conflict');
  store.close();
  store = open();
  assert.deepEqual(store.submit(event(), actor), result);
  assert.equal(store.page('/about/', actor).targets[0].version, 1);
  assert.equal(store.history(target.id, actor)[0].note, 'Fictional review note');
  assert.equal(store.history(target.id, actor).length, 1);
  store.close();
  assert.throws(
    () => new ReviewStore({ filename, census, expected: { ...expected, stage: 'd'.repeat(64) } }),
    /binding/,
  );
});
test('stale positives rejected, negative feedback quarantined and sticky across restart', (t) => {
  const { open } = fixture(t);
  let store = open();
  store.submit(event(), actor);
  assert.equal(store.submit(event({ key: 'synthetic-request-00000002' }), actor).disposition, 'stale');
  const late = event({ candidate: 'older-fixture', key: 'synthetic-request-00000003', action: 'investigate' });
  assert.equal(store.submit(late, actor).disposition, 'quarantined');
  store.close();
  store = open();
  assert.equal(store.history(target.id, actor).length, 2);
  assert.equal(store.history(target.id, actor)[0].candidate, 'older-fixture');
  const followup = store.submit(event({ version: 2, key: 'synthetic-request-00000004' }), actor);
  assert.equal(followup.blocked, true);
  assert.equal(followup.disposition, 'quarantined');
  assert.equal(store.page('/about/', actor).targets[0].blocked, 1);
  store.close();
});
test('altered graph, unknown target and unrecognized payload refused', () => {
  assert.throws(
    () =>
      new ReviewStore({
        filename: ':memory:',
        census: { ...census, targets: [{ ...target, route: '/altered/' }] },
        expected,
      }),
    /altered/,
  );
  const store = new ReviewStore({ filename: ':memory:', census, expected });
  assert.throws(() => store.submit(event({ target: 'other' }), actor), /unknown/);
  assert.throws(() => store.submit(event({ actor: 'spoof' }), actor), /invalid/);
  assert.throws(() => store.submit(event({ action: 'authorize' }), actor), /invalid/);
  assert.throws(() => store.submit(event({ action: 'changes', note: '' }), actor), /invalid/);
  store.close();
});
