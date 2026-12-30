import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { prepareSource } from '../code/build-local.mjs';
const sourcePaths = [
  'site/layouts/Base.astro',
  'site/components/ReportLink.astro',
  'site/pages/privacy.astro',
  'site/pages/about.astro',
  'site/atlas/figures.mjs',
  'site/scripts/approved-tte.ts',
];
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'valvia-private-policy-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const original = sourcePaths.map((path) => [path, readFileSync(resolve(path), 'utf8')]);
  for (const [path, data] of original) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), data);
  }
  return { root, original };
}
test('private preview copy explicitly distinguishes account, hosting and statistics boundaries without changing production source', (t) => {
  const { root, original } = fixture(t);
  prepareSource(root, { privatePreview: true, privateReview: true, privacyNoticeRevision: true });
  const policy = readFileSync(join(root, 'site/pages/privacy.astro'), 'utf8');
  assert.match(policy, /Access requires an individually approved Google account/);
  assert.match(policy, /public Valvia website remains free to use without an account/);
  assert.match(policy, /private staging service is hosted by UpCloud in Stockholm/);
  assert.match(policy, /Private review records keep provisional comments/);
  assert.match(policy, /cannot authorise publication/);
  assert.match(policy, /mailto:valvia\.echo@gmail\.com/);
  assert.doesNotMatch(
    policy,
    /A private contact address has not yet been published|Download for offline use|GitHub logs and stores visitors/,
  );
  for (const [path, data] of original) assert.equal(readFileSync(resolve(path), 'utf8'), data);
});
test('browse-only preview does not claim that a private review ledger is active', (t) => {
  const { root } = fixture(t);
  prepareSource(root, { privatePreview: true, privacyNoticeRevision: true });
  const policy = readFileSync(join(root, 'site/pages/privacy.astro'), 'utf8');
  assert.match(policy, /approved Google account/);
  assert.doesNotMatch(policy, /Private review records keep provisional comments/);
});

test('current hosted candidate source remains pinned until explicit new candidate', (t) => {
  const { root } = fixture(t);
  prepareSource(root, { privatePreview: true, privateReview: true });
  const policy = readFileSync(join(root, 'site/pages/privacy.astro'), 'utf8');
  assert.doesNotMatch(policy, /Private review records keep provisional comments/);
});
