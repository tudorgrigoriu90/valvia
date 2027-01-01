import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { mkdtempSync, rmSync, symlinkSync, linkSync, statSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { join } from 'node:path';
import { PrototypeStore } from '../workspace/prototype-store.mjs';

const fac = { id: 'phase-switch', revision: 1, digest: 'a'.repeat(64) };
const index = { id: 'algorithm-list', revision: 1, digest: 'b'.repeat(64) };
const next = { ...fac, revision: 2, digest: 'c'.repeat(64) };
const owner = { role: 'owner', id: 'example-owner' };
const decision = (item = fac, version = 0, patch = {}) => ({
  ...item,
  version,
  key: 'example-idempotency-key-' + item.id + '-' + item.revision + '-' + version,
  action: 'approved',
  note: '',
  context: 'End-systole · Measurements',
  ...patch,
});
function directory(t) {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-prototype-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'prototype.sqlite');
}
function open(t, filename = ':memory:', items = [fac], priorItems = []) {
  const db = new PrototypeStore({ filename, items, priorItems });
  t.after(() => db.close());
  return db;
}

test('one click saves only the current design and an identical retry is a replay', (t) => {
  const db = open(t, ':memory:', [index, fac]);
  const p = decision();
  assert.deepEqual(db.submit(p, owner), { status: 200, disposition: 'recorded' });
  assert.equal(db.submit(p, owner).disposition, 'replayed');
  assert.equal(db.submit({ ...p, note: 'different' }, owner).disposition, 'key-conflict');
  assert.equal(db.submit(p, { ...owner, id: 'other' }).status, 409);
  assert.equal(db.submit(decision(fac, 1), owner).status, 409);
  const [unrelated, row] = db.read();
  assert.equal(unrelated.status, 'pending');
  assert.equal(row.status, 'approved');
  assert.equal(row.version, 1);
  assert.equal(row.history.length, 1);
  assert.equal(row.history[0].context, p.context);
  assert.ok(Number.isFinite(Date.parse(row.history[0].at)));
  assert.doesNotMatch(JSON.stringify(row), /example-owner|idempotency-key/);
});

test('rejects unauthorized users, extra fields, invalid text, unsupported actions and unbound targets', (t) => {
  const db = open(t);
  for (const actor of [null, {}, { ...owner, role: 'viewer' }, { ...owner, id: '' }])
    assert.equal(db.submit(decision(), actor).status, 403);
  const p = decision();
  for (const patch of [
    { admin: true },
    { context: null },
    { note: 'x'.repeat(1001) },
    { context: 'x'.repeat(201) },
    { key: 'short' },
    { action: 'reviewed' },
    { action: 'publish' },
    { note: 'a\u0000b' },
    { note: '\uD800' },
    { version: -1 },
    { revision: 0 },
    { action: 'changes', note: ' ' },
    { action: 'investigate' },
    { action: 'comment' },
    { action: 'rejected' },
  ])
    assert.equal(db.submit({ ...p, ...patch }, owner).status, 400);
  for (const patch of [{ digest: index.digest }, { id: index.id }, { revision: 2 }, { version: 1 }])
    assert.equal(db.submit({ ...p, ...patch }, owner).status, 409);
  assert.equal(db.read()[0].version, 0);
});

test('stale concerns require a fresh read and explicit reconfirmation, with no silent write', (t) => {
  const db = open(t);
  const note = '<b>literal</b> "Å"';
  db.submit(decision(), owner);
  const concern = decision(fac, 0, { action: 'changes', note, key: 'another-testing-key-0001' });
  assert.deepEqual(db.submit(concern, owner), { status: 409, disposition: 'stale' });
  assert.equal(db.read()[0].history.length, 1);
  assert.equal(db.submit({ ...concern, version: 1 }, owner).status, 200);
  assert.equal(db.submit(decision(fac, 2), owner).status, 409);
  assert.equal(db.submit(decision(fac, 2, { action: 'comment', note: 'Keep visible' }), owner).status, 200);
  const row = db.read()[0];
  assert.equal(row.history[1].note, note);
  assert.equal(row.blocked, true);
  assert.equal(row.status, 'changes');
  assert.equal(row.version, 3);
});

test('catalog rejects invalid IDs, duplicates, malformed digests and ambiguous prior revisions', (t) => {
  for (const items of [
    [fac, fac],
    [{ ...fac, id: 'Bad Id' }],
    [{ ...fac, digest: 'x' }],
    [{ ...fac, archived: 'true' }],
    [{ ...fac, revision: -1 }],
  ])
    assert.throws(() => open(t, ':memory:', items));
  for (const prior of [[next], [index], [fac, fac]]) assert.throws(() => open(t, ':memory:', [next], prior));
  assert.deepEqual(open(t, ':memory:', []).read(), []);
});

test('a later revision preserves history and blockers without copying approvals', (t) => {
  const filename = directory(t);
  const db = open(t, filename, [fac, index]);
  assert.equal(statSync(filename).mode & 0o777, 0o600);
  db.submit(decision(), owner);
  db.submit(decision(index, 0, { action: 'investigate', note: 'Check the source' }), owner);
  const other = { ...index, revision: 2 };
  const newer = open(t, filename, [next, other], [index, fac]);
  assert.equal(db.submit(decision(fac, 1), owner).status, 409);
  assert.throws(() => db.read(), /catalog changed/);
  const [one, two] = newer.read();
  assert.equal(one.status, 'pending');
  assert.equal(one.version, 0);
  assert.equal(one.history[0].revision, 1);
  assert.equal(two.blocked, true);
  assert.equal(newer.submit(decision(other), owner).status, 409);
  assert.equal(newer.submit(decision(next), owner).status, 200);
  assert.throws(() => open(t, filename, [fac]), /rollback/);
  assert.throws(() => open(t, filename, [{ ...next, digest: index.digest }]), /digest/);
  assert.equal(newer.read()[0].status, 'approved');
});

test('first open may start at revision two, earlier digests stay bound and archive is immutable', (t) => {
  const filename = directory(t);
  const db = open(t, filename, [next], [fac]);
  assert.equal(db.read()[0].history.length, 0);
  assert.equal(db.submit(decision(next), owner).status, 200);
  db.close();
  assert.throws(() => open(t, filename, [next], [{ ...fac, digest: index.digest }]), /digest/);
  const archive = open(t, filename, [{ ...next, archived: true }]);
  assert.equal(archive.read()[0].history.length, 1);
  assert.equal(archive.read()[0].archived, true);
  assert.equal(archive.submit(decision(next, 1, { action: 'comment', note: 'No' }), owner).status, 409);
  assert.throws(() => open(t, filename, [next]), /archived/);
});

test('two handles on the same catalog serialize state changes with expected versions', (t) => {
  const filename = directory(t);
  const db1 = open(t, filename);
  const db2 = open(t, filename);
  assert.equal(db1.submit(decision(), owner).status, 200);
  assert.equal(db2.submit(decision(fac, 0, { key: 'different-tab-request-1234' }), owner).status, 409);
  assert.equal(db2.read()[0].version, 1);
});

test('rejects shared paths, links, unexpected sidecars and unrelated SQLite databases without modifying them', (t) => {
  const filename = directory(t);
  assert.throws(() => open(t, 'relative.sqlite'));
  const other = filename + '.other';
  const foreign = new DatabaseSync(other);
  foreign.exec('CREATE TABLE unrelated(n INTEGER);');
  foreign.close();
  chmodSync(other, 0o600);
  const before = readFileSync(other);
  assert.throws(() => open(t, other), /separate/);
  assert.deepEqual(readFileSync(other), before);
  symlinkSync(other, filename);
  assert.throws(() => open(t, filename));
  rmSync(filename);
  linkSync(other, filename);
  assert.throws(() => open(t, filename));
  rmSync(filename);
  writeFileSync(filename, '', { mode: 0o600 });
  chmodSync(filename, 0o644);
  assert.throws(() => open(t, filename));
  chmodSync(filename, 0o600);
  writeFileSync(filename + '-journal', '');
  assert.throws(() => open(t, filename), /sidecar/);
});

test('dropping a known design without preserving its history refuses the entire catalog', (t) => {
  const filename = directory(t);
  const old = open(t, filename, [fac, index]);
  assert.throws(() => open(t, filename, [next], [fac]), /omitted/);
  assert.equal(old.read().length, 2);
  assert.equal(old.submit(decision(), owner).status, 200);
});

test('independent approved design leaves an unfinished work item and its comment intact after restart', (t) => {
  const filename = directory(t);
  const a = { id: 'wording-correction', revision: 1, digest: '1'.repeat(64) };
  const b = { id: 'future-method', revision: 1, digest: '2'.repeat(64) };
  const first = open(t, filename, [a, b]);
  assert.equal(
    first.submit(decision(b, 0, { action: 'comment', note: 'Synthetic unfinished work' }), owner).status,
    200,
  );
  const priorB = first.read()[1];
  assert.equal(first.submit(decision(a), owner).status, 200);
  first.close();
  const after = open(t, filename, [a, b]);
  assert.equal(after.read()[0].status, 'approved');
  assert.equal(after.read()[0].history.length, 1);
  assert.deepEqual(after.read()[1], priorB);
  assert.equal(after.read()[1].status, 'pending');
  assert.equal(after.submit(decision({ ...a, revision: 2 }), owner).status, 409);
});
