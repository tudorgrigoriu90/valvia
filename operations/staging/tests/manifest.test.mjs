import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, symlinkSync, linkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileManifest, targetDigest } from '../code/manifest.mjs';
function dir(t) {
  const root = mkdtempSync(join(tmpdir(), 'valvia-tree-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}
test('stable target mapping keeps key order irrelevant and frame order significant', () => {
  const h = targetDigest('atlas', { frames: ['ed', 'es'], source: { id: 1, label: 'FAC' } });
  assert.equal(h, targetDigest('atlas', { source: { label: 'FAC', id: 1 }, frames: ['ed', 'es'] }));
  assert.notEqual(h, targetDigest('atlas', { source: { label: 'FAC', id: 1 }, frames: ['es', 'ed'] }));
  assert.notEqual(h, targetDigest('guide', { source: { label: 'FAC', id: 1 }, frames: ['ed', 'es'] }));
  for (const v of [undefined, Infinity, NaN, new Date(), new Array(1), -0])
    assert.throws(() => targetDigest('test', { v }));
});
test('independent outputs with the same files hash equally and a changed binary blocks equality', (t) => {
  const a = dir(t),
    b = dir(t);
  for (const root of [a, b]) {
    mkdirSync(join(root, 'assets'));
    writeFileSync(join(root, 'index.html'), 'Valvia');
    writeFileSync(join(root, 'assets', 'figure.png'), Buffer.from([1, 0, 254]));
  }
  const m = fileManifest(a);
  assert.deepEqual(m, fileManifest(b));
  assert.deepEqual(
    m.files.map((x) => x.path),
    ['assets/figure.png', 'index.html'],
  );
  writeFileSync(join(b, 'assets', 'figure.png'), Buffer.from([1, 0, 255]));
  assert.notEqual(m.digest, fileManifest(b).digest);
});
test('rejects empty output, symbolic links, hard links and case collisions', (t) => {
  const a = dir(t),
    b = dir(t),
    c = dir(t);
  assert.throws(() => fileManifest(a));
  symlinkSync(b, join(a, 'link'));
  assert.throws(() => fileManifest(a));
  writeFileSync(join(b, 'a'), 'x');
  linkSync(join(b, 'a'), join(b, 'b'));
  assert.throws(() => fileManifest(b));
  writeFileSync(join(c, 'A'), 'x');
  writeFileSync(join(c, 'a'), 'x');
  assert.throws(() => fileManifest(c));
});

import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('operator commands pass a conforming fixture and refuse a different tree or malformed stage', (t) => {
  const root = dir(t);
  const cmd = (file, ...args) =>
    spawnSync(process.execPath, [fileURLToPath(new URL('../code/' + file + '.mjs', import.meta.url)), ...args], {
      encoding: 'utf8',
    });
  assert.equal(cmd('inspect-stage').status, 2);
  assert.equal(cmd('inspect-stage', root).status, 1);
  writeFileSync(
    join(root, 'index.html'),
    '<html><head><meta name="robots" content="noindex"></head><body><aside data-valvia-stage="rc1">Valvia Staging · rc1</aside><main>Review</main></body></html>',
  );
  assert.equal(cmd('inspect-stage', root).status, 0);
  const expected = JSON.parse(cmd('manifest', root).stdout).digest;
  assert.equal(cmd('manifest', root, expected).status, 0);
  writeFileSync(join(root, 'index.html'), 'Another build');
  assert.equal(cmd('manifest', root, expected).status, 1);
});
