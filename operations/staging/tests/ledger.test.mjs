import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Ledger } from '../code/ledger.mjs';

const engineer = { id: 'eng-1', role: 'engineer' };
const reviewer = { id: 'reviewer-1', role: 'reviewer' };
const target = (id, digit = '1', opts = {}) => ({ id, digest: digit.repeat(64), ...opts });
function database(t, file = ':memory:') {
  const db = new Ledger(file);
  t.after(() => db.close());
  return db;
}
function filename(t) {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-ledger-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'reviews.db');
}
const register = (db, id, previous, targets) => db.register({ id, previous, targets }, engineer);
const approve = (db, id, element, version = 0, note) => db.decide(id, element, version, 'approved', reviewer, note);
const get = (db, id, element) => db.summary(id).targets.find((t) => t.id === element);

test('rejects empty or incomplete scopes and retains a usable head', (t) => {
  const db = database(t);
  const a = target('a');
  for (const bad of [
    [],
    [a, a],
    [target('a', '1', { required: false })],
    [target('a', '1', { dependsOn: ['b'] })],
    [target('a', '1', { dependsOn: ['b'] }), target('b', '1', { dependsOn: ['a'] })],
    [{ ...a, digest: 'abc' }],
    [{ ...a, digest: undefined }],
    [{ ...a, required: 0 }],
    [{ ...a, scope: null }],
  ]) {
    assert.throws(() => register(db, 'one', null, bad));
  }
  assert.throws(() => db.register({ id: 'one', targets: [a] }, engineer), /predecessor/);
  assert.throws(() => db.register({ id: 'one', previous: null, targets: [a] }, reviewer), /Engineer/);
  register(db, 'one', null, [a]);
  assert.throws(() => register(db, 'two', null, [a]), /Stale predecessor/);
  assert.throws(() => register(db, 'one', 'one', [a]), /UNIQUE/);
  assert.throws(() => register(db, 'two', 'one', [target('b')]), /Missing/);
  assert.throws(() => register(db, 'two', 'one', [{ ...a, required: false }, target('b')]), /downgraded/);
  assert.throws(() => db.summary('bogus'), /Unknown/);
  assert.throws(() => db.summary('one', []), /external scope/);
  approve(db, 'one', 'a');
  assert.equal(db.summary('one', ['a']).ready, true);
  assert.deepEqual(db.summary('one', ['a', 'b']).blockers, ['missing:b']);
  assert.deepEqual(db.summary('one', ['b']).blockers, ['missing:b', 'unexpected:a']);
});

test('updates invalidate linked targets only and older approvals do not reappear after revert', (t) => {
  const db = database(t);
  const group = (a, b) => [
    target('guide', '1', { dependsOn: ['row'] }),
    target('row', '1', { scope: 'adult', dependsOn: ['overlay', 'label'] }),
    target('overlay', a),
    target('label', b),
    target('other'),
  ];
  register(db, 'v1', null, group('1', '1'));
  for (const { id } of group('1', '1')) approve(db, 'v1', id);
  assert.equal(db.summary('v1').ready, true);
  register(db, 'v2', 'v1', group('2', '1'));
  assert.deepEqual(db.summary('v2').blockers, ['guide:pending', 'overlay:pending', 'row:pending']);
  assert.equal(get(db, 'v2', 'other').approvedOn, 'v1');
  assert.equal(get(db, 'v2', 'other').approvedBy, reviewer.id);
  assert.equal(get(db, 'v2', 'row').approvedBy, null);
  assert.equal(db.summary('v1').ready, false);
  assert.throws(() => approve(db, 'v1', 'other', 1), /Superseded/);
  register(db, 'v3', 'v2', group('1', '1'));
  assert.equal(get(db, 'v3', 'guide').status, 'pending');
  assert.equal(get(db, 'v3', 'other').status, 'approved');
  assert.equal(get(db, 'v3', 'guide').effective, get(db, 'v1', 'guide').effective);
  assert.equal(db.history('v3', 'overlay')[0].action, 'invalidated');
  assert.equal(db.history('v3', 'other')[0].action, 'carried');
});

test('normalises dependency order and invalidates on re-scoping or rewiring', (t) => {
  const db = database(t);
  const graph = (scope, deps) => [target('frame', '1', { scope, dependsOn: deps }), target('left'), target('right')];
  register(db, 'c1', null, graph('adult', ['left', 'right']));
  for (const x of ['left', 'right', 'frame']) approve(db, 'c1', x);
  register(db, 'c2', 'c1', graph('adult', ['right', 'left']));
  assert.equal(db.summary('c2').ready, true);
  register(db, 'c3', 'c2', graph('child', ['left', 'right']));
  assert.deepEqual(db.summary('c3').blockers, ['frame:pending']);
  approve(db, 'c3', 'frame');
  register(db, 'c4', 'c3', graph('child', ['left']));
  assert.deepEqual(db.summary('c4').blockers, ['frame:pending']);
});

test('roles, text comments, unresolved rejections and engineer handoff', (t) => {
  const db = database(t);
  register(db, 'c1', null, [target('guide')]);
  assert.throws(() => db.decide('c1', 'guide', 0, 'approved', engineer), /Reviewer/);
  assert.throws(() => db.decide('c1', 'guide', 0, 'rejected', engineer, 'bad fit'), /role/);
  assert.throws(() => db.decide('c1', 'guide', 0, 'changes', reviewer), /note/);
  assert.throws(() => db.decide('c1', 'guide', 0, 'ready', engineer, 'handoff'), /active issue/);
  assert.throws(() => db.comment('c1', 'guide', 0, ' ', reviewer), /note/);
  assert.throws(() => db.comment('c1', 'guide', 0, 'test', { id: 'who', role: 'visitor' }), /actor/);
  assert.throws(() => approve(db, 'c1', 'missing'), /Unknown/);
  assert.equal(db.comment('c1', 'guide', 0, 'Check figure 2. Å, μ, <strong>', reviewer), 1);
  assert.equal(db.decide('c1', 'guide', 1, 'rejected', reviewer, 'Incorrect panel'), 2);
  assert.throws(() => approve(db, 'c1', 'guide', 2, 'reviewed'), /handoff/);
  register(db, 'c2', 'c1', [target('guide', '2')]);
  assert.equal(get(db, 'c2', 'guide').issue, 'rejected');
  assert.equal(get(db, 'c2', 'guide').status, 'pending');
  assert.throws(() => db.decide('c2', 'guide', 0, 'ready', reviewer, 'updated'), /Engineer/);
  assert.equal(db.decide('c2', 'guide', 0, 'ready', engineer, 'Panel updated'), 1);
  assert.equal(db.summary('c2').ready, false);
  assert.throws(() => approve(db, 'c2', 'guide', 1), /note/);
  assert.equal(approve(db, 'c2', 'guide', 1, 'Verified panel against Figure 2'), 2);
  assert.equal(db.summary('c2').ready, true);
  assert.equal(db.history('c1', 'guide')[1].note, 'Check figure 2. Å, μ, <strong>');
  assert.deepEqual(
    db.history('c2', 'guide').map((e) => e.action),
    ['invalidated', 'ready', 'approved'],
  );
  db.comment('c2', 'guide', 2, 'For reference only', engineer);
  assert.equal(db.summary('c2').ready, true);
  db.decide('c2', 'guide', 3, 'changes', reviewer, 'Another issue');
  assert.equal(db.summary('c2').ready, false);
});

test('engineer discovery blocks release even on optional items, survives a new build', (t) => {
  const db = database(t);
  const set = [target('title'), target('context', '1', { required: false })];
  register(db, 'c1', null, set);
  approve(db, 'c1', 'title');
  assert.equal(db.summary('c1').ready, true);
  db.decide('c1', 'context', 0, 'investigate', engineer, 'Scope may affect a shared component');
  assert.deepEqual(db.summary('c1').blockers, ['context:investigate']);
  register(db, 'c2', 'c1', set);
  assert.equal(get(db, 'c2', 'context').issue, 'investigate');
  db.decide('c2', 'context', 0, 'ready', engineer, 'Verified affected routes');
  register(db, 'c3', 'c2', [set[0], { ...set[1], digest: '3'.repeat(64) }]);
  assert.deepEqual(db.summary('c3').blockers, ['context:pending']);
  assert.throws(() => approve(db, 'c3', 'context', 0, 'Approved'), /handoff/);
});

test('file restart, a two-connection stale write and append-only guards', (t) => {
  const path = filename(t);
  const db = new Ledger(path);
  register(db, 'c1', null, [target('title')]);
  db.close();
  const writer = database(t, path),
    other = database(t, path);
  const old = get(other, 'c1', 'title').version;
  assert.equal(approve(writer, 'c1', 'title'), 1);
  assert.throws(() => other.comment('c1', 'title', old, 'Older tab', reviewer), /Stale version/);
  assert.equal(other.comment('c1', 'title', 1, 'Current tab', reviewer), 2);
  register(writer, 'c2', 'c1', [target('title', '2')]);
  assert.throws(() => other.comment('c1', 'title', 2, 'Stale candidate', reviewer), /Superseded/);
  assert.throws(() => register(other, 'c3', 'c1', [target('title')]), /Stale predecessor/);
  const raw = new DatabaseSync(path);
  try {
    assert.throws(() => raw.exec('DELETE FROM review_event'), /Append-only/);
    assert.throws(() => raw.exec("UPDATE review_event SET note='tampered'"), /Append-only/);
    assert.equal(raw.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
  } finally {
    raw.close();
  }
});

test('failure halfway through candidate registration rolls back the entire snapshot', (t) => {
  const path = filename(t);
  const db = database(t, path);
  register(db, 'one', null, [target('a')]);
  approve(db, 'one', 'a');
  const raw = new DatabaseSync(path);
  try {
    raw.exec(`CREATE TRIGGER simulate_error BEFORE INSERT ON review_event
      WHEN NEW.id='b' BEGIN SELECT RAISE(ABORT,'simulated write error'); END;`);
    assert.throws(() => register(db, 'two', 'one', [target('a', '2'), target('b')]), /simulated write error/);
    assert.equal(db.summary('one').ready, true);
    assert.throws(() => db.summary('two'), /Unknown candidate/);
    assert.equal(raw.prepare("SELECT count(*) n FROM target WHERE candidate='two'").get().n, 0);
    raw.exec('DROP TRIGGER simulate_error');
    register(db, 'two', 'one', [target('a', '2'), target('b')]);
    assert.deepEqual(db.summary('two').blockers, ['a:pending', 'b:pending']);
  } finally {
    raw.close();
  }
});
