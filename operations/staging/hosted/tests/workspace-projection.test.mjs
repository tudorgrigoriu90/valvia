import test from 'node:test';
import assert from 'node:assert/strict';
import { projectPage } from '../workspace/page-projection.mjs';
const a = 'a'.repeat(64),
  b = 'b'.repeat(64),
  route = '/measurement-atlas/rv-fac-adult/';
const { candidate, graph, stage } = { candidate: 'fixture', graph: a, stage: b };
const targets = ['13a', '13c'].map((frame, i) => ({
  route,
  kind: 'atlas-frame',
  id: 'example-' + frame,
  anchor: 'frame-' + frame,
  digest: i ? a : b,
}));
const expected = { candidate, graph, stage, route, targets };
const page = {
  candidate,
  graph,
  stage,
  publicationEligible: false,
  csrf: 'test-only',
  targets: targets.map((t, i) => ({
    ...t,
    blocked: i,
    status: i ? 'quarantined' : 'reviewed',
    version: 2,
    actor: 'omit',
  })),
};
const project = (mod) => projectPage({ ...page, ...mod }, expected);
const first = (mod) => project({ targets: [{ ...page.targets[0], ...mod }, page.targets[1]] });
test('projection has stable census order, page-only coverage, no session data or assumed carry-forward', () => {
  const result = project({ targets: [...page.targets].reverse() });
  assert.deepEqual(result.counts, { pending: 0, hold: 1, provisional: 1 });
  assert.equal(result.coverage, 'one-page');
  assert.equal(result.rows[0].id, targets[0].id);
  assert.equal(result.publicationEligible, false);
  assert.doesNotMatch(JSON.stringify(result), /test-only|actor|omit|csrf|retained/);
});
test('mixed pages and scope ambiguity stop the projection', () => {
  for (const patch of [
    { stage: a },
    { candidate: 'different' },
    { graph: b },
    { publicationEligible: true },
    { targets: [] },
    { targets: [page.targets[1], page.targets[1]] },
  ])
    assert.throws(() => project(patch));
  for (const patch of [
    { id: 'absent' },
    { route: '/other/' },
    { digest: a },
    { kind: 'other' },
    { anchor: 'other' },
    { version: -1 },
    { blocked: false },
    { status: 'approved' },
    { status: 'investigate' },
  ])
    assert.throws(() => first(patch));
});
test('flagged positives cannot hide blockers and comments can leave a target pending', () => {
  assert.equal(first({ blocked: 1 }).rows[0].bucket, 'hold');
  assert.equal(first({ version: 1, status: 'pending' }).rows[0].bucket, 'pending');
});
