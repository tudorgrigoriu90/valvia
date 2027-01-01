import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { verifyReviewBinding } from '../server.mjs';
import { baseline } from '../../code/build-local.mjs';

test('review operator binding pins exact private census bytes, stage, source and candidate', () => {
  const census = { sourceTree: 'fixture-tree' };
  const bytes = Buffer.from(JSON.stringify(census));
  const record = { candidate: 'fixture-review', manifest: { digest: 'a'.repeat(64) }, sourceTree: census.sourceTree };
  const binding = {
    candidate: record.candidate,
    stage: record.manifest.digest,
    revision: baseline,
    sourceTree: census.sourceTree,
    censusSha256: createHash('sha256').update(bytes).digest('hex'),
  };
  assert.deepEqual(verifyReviewBinding(record, binding, bytes), census);
  for (const changed of [{ candidate: 'wrong' }, { stage: 'wrong' }, { revision: 'wrong' }, { sourceTree: 'wrong' }])
    assert.throws(() => verifyReviewBinding(record, { ...binding, ...changed }, bytes), /binding/);
  assert.throws(() => verifyReviewBinding(record, binding, Buffer.from('bad')), /binding/);
});

import { verifyRotationBinding } from '../server.mjs';
test('private rotation binding is exact, fixed and separate from any publication authority', () => {
  const from = {
    candidate: 'review-baseline-' + baseline.slice(0, 8),
    graph: '1'.repeat(64),
    stage: '2'.repeat(64),
    publicationEligible: false,
  };
  const to = {
    candidate: from.candidate + '-policy-v3',
    graph: '3'.repeat(64),
    stage: '4'.repeat(64),
    publicationEligible: false,
  };
  const record = { candidate: to.candidate, manifest: { digest: to.stage } },
    binding = { candidate: to.candidate, stage: to.stage, graph: to.graph };
  const rotation = { from, to, receiptDigest: '5'.repeat(64) };
  assert.equal(verifyRotationBinding(record, binding, rotation), rotation.receiptDigest);
  for (const changed of [
    { ...rotation, receiptDigest: 'bad' },
    { ...rotation, to: { ...to, stage: from.stage } },
    { ...rotation, to: { ...to, graph: '6'.repeat(64) } },
    { ...rotation, to: { ...to, publicationEligible: true } },
    { ...rotation, from: { ...from, candidate: 'wrong' } },
    { ...rotation, publish: true },
  ])
    assert.throws(() => verifyRotationBinding(record, binding, changed), /rotation binding/);
});
