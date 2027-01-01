import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Desk } from '../code/desk.mjs';
import {
  sample,
  rehearse,
  engineer,
  reviewer,
  owner,
  ci,
  event,
  simulateChecks,
  authorize,
  approvePending,
} from '../examples/rehearsal.mjs';

const item = { candidate: 'rc1', target: 'atlas.frame-selector', version: 1 };
function init(t, filename) {
  const d = new Desk(filename);
  t.after(() => d.close());
  d.register({ ...sample(1), previous: null, version: 0 }, engineer);
  approvePending(d);
  simulateChecks(d);
  authorize(d);
  return d;
}
test('real ledger and policy integration exercise, including fresh authorisation', () => {
  const rows = rehearse();
  assert.deepEqual(
    rows.map((r) => r.eligible),
    [false, false, true, false, false, false, false, true],
  );
  assert.deepEqual(rows[4].approvals, ['about.spelling']);
  assert.ok(rows.slice(3).every((r) => r.lane === 'full'));
  assert.equal(rows[5].outstanding, 12);
});
test('a late note in a second session cancels the exact owner decision and persists', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'desk-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filename = join(dir, 'private.sqlite');
  const first = init(t, filename);
  const old = first.current();
  const second = new Desk(filename);
  second.review({ ...item, action: 'comment', note: 'No further revision.' }, reviewer);
  second.close();
  assert.throws(() => first.review({ ...item, action: 'approved' }, reviewer), /Stale version/);
  assert.throws(() => event(first, { type: 'authorize', approvalKey: old.approvalKey }, owner), /stale approval/);
  const v = first.current();
  assert.equal(v.ready, true);
  assert.equal(v.canRelease, false);
  const reopened = new Desk(filename);
  t.after(() => reopened.close());
  assert.deepEqual(reopened.current(), v);
  assert.equal(authorize(reopened).canRelease, true);
  assert.equal(first.current().canRelease, true);
});
test('investigate triggers full regression even if the request understates risk', (t) => {
  const d = init(t);
  const old = d.current();
  const v = d.review({ ...item, action: 'investigate', level: 'bounded', note: 'Unexpected frame.' }, reviewer);
  assert.equal(v.lane, 'full');
  assert.equal(v.canRelease, false);
  assert.throws(() =>
    d.command(
      { candidate: 'rc1', epoch: old.epoch, type: 'test', name: 'verify', result: 'pass', evidence: 'stale' },
      ci,
    ),
  );
  simulateChecks(d);
  assert.throws(() => authorize(d));
  d.review({ ...item, version: 2, action: 'ready', note: 'Frame confirmed.' }, engineer);
  assert.throws(
    () => d.review({ ...item, version: 3, action: 'approved', note: 'Self-check.' }, { ...reviewer, id: engineer.id }),
    /independent/,
  );
  const fixed = d.review({ ...item, version: 3, action: 'approved', note: 'Confirmed separately.' }, reviewer);
  assert.equal(fixed.lane, 'full');
  assert.equal(fixed.canRelease, false);
  assert.equal(authorize(d).canRelease, true);
});
test('a failed policy update rolls back the item and release snapshot together', (t) => {
  const d = init(t);
  const old = d.current();
  assert.throws(() => d.review({ ...item, action: 'changes', note: 'Wrong', level: 'typo' }, reviewer));
  assert.deepEqual(d.current(), old);
  assert.equal(d.history(item.candidate, item.target).length, 2);
  assert.equal(
    d.review({ ...item, action: 'changes', level: 'bounded', note: 'Button caption' }, reviewer).lane,
    'standard',
  );
});
test('registration rolls back when external expected scope disagrees with ledger', (t) => {
  const d = init(t);
  const old = d.current(),
    next = sample(2);
  next.build.required.push('extra');
  assert.throws(() => d.register({ ...next, previous: 'rc1', version: old.version }, engineer), /scope/);
  assert.deepEqual(d.current(), old);
  const v = d.register({ ...sample(2), previous: 'rc1', version: old.version }, engineer);
  assert.equal(v.candidate, 'rc2');
  assert.equal(v.canRelease, false);
  assert.throws(() => d.register({ ...sample(3), previous: 'rc2', version: old.version }, engineer), /stale/);
  assert.throws(() => d.review({ ...item, action: 'comment', note: 'old' }, reviewer), /stale/);
  assert.throws(() => d.command({ type: 'replace' }, engineer));
});
test('engineering handoff and independent reviewer required after carry-over', (t) => {
  const d = init(t);
  d.review({ ...item, action: 'rejected', note: 'Investigate.' }, reviewer);
  d.review({ ...item, action: 'ready', version: 2, note: 'Verified fixture.' }, engineer);
  const next = sample(2);
  next.targets = sample().targets;
  d.register({ ...next, previous: 'rc1', version: d.current().version }, engineer);
  const approval = { ...item, candidate: 'rc2', version: 0, action: 'approved', note: 'Checked.' };
  assert.throws(() => d.review(approval, { ...reviewer, id: engineer.id }), /independent/);
  assert.equal(d.review(approval, reviewer).review.ready, true);
  assert.equal(d.events().at(-1).entry.type, 'replace');
});
test('a fresh input cannot reset a release or smuggle an invalid id', (t) => {
  const d = init(t);
  assert.throws(() =>
    d.register({ ...sample(2), previous: 'rc1', version: d.current().version, release: 'other' }, engineer),
  );
  const next = sample(2);
  next.build.id = 'nested/rc';
  assert.throws(() => d.register({ ...next, previous: 'rc1', version: d.current().version }, engineer));
  assert.equal(d.current().candidate, 'rc1');
});

test('an optional broader check that fails still cancels a copy release', (t) => {
  const d = init(t);
  const old = d.current();
  const v = event(d, { type: 'test', name: 'cross-module-regression', result: 'fail', evidence: 'run-optional' }, ci);
  assert.equal(v.lane, 'full');
  assert.equal(v.canRelease, false);
  const w = d.command(
    { candidate: 'rc1', epoch: old.epoch, type: 'test', name: 'verify', result: 'fail', evidence: 'parallel' },
    ci,
  );
  assert.equal(w.findings.length, 2);
  assert.equal(w.canRelease, false);
});
test('a risk-labelled comment cannot be silently nonblocking', (t) => {
  const d = init(t);
  const v = d.review({ ...item, action: 'comment', level: 'serious', note: 'Wrong frame' }, reviewer);
  assert.equal(v.lane, 'full');
  assert.ok(v.review.blockers.includes('atlas.frame-selector:investigate'));
  assert.equal(v.canRelease, false);
});
test('a late serious finding after a bounded one escalates and its resolution is per build', (t) => {
  const d = init(t);
  const old = d.current();
  d.review({ ...item, action: 'changes', level: 'bounded', note: 'Caption.' }, reviewer);
  const s = d.command(
    { candidate: 'rc1', epoch: old.epoch, type: 'finding', level: 'serious', key: 'case-2', note: 'Shared defect.' },
    engineer,
  );
  assert.equal(s.lane, 'full');
  event(d, { type: 'disposition', key: 'case-2', note: 'Resolution.' }, engineer);
  event(d, { type: 'resolve', key: 'case-2', note: 'Verified.' }, reviewer);
  const v = d.register({ ...sample(2), previous: 'rc1', version: d.current().version }, engineer);
  assert.ok(v.blockers.includes('case-2'));
  assert.throws(() => event(d, { type: 'resolve', key: 'case-2', note: 'Verify again.' }, reviewer));
});

test('an explicit withdrawal takes effect immediately and cannot be undone by stale approval', (t) => {
  const d = init(t);
  const old = d.current();
  const v = event(d, { type: 'revoke', note: 'Owner requested a hold.' }, owner);
  assert.equal(v.canRelease, false);
  assert.ok(v.missing.includes('verify'));
  assert.ok(v.epoch > old.epoch);
  simulateChecks(d);
  assert.throws(() => event(d, { type: 'authorize', approvalKey: old.approvalKey }, owner), /stale approval/);
  assert.equal(authorize(d).canRelease, true);
});
