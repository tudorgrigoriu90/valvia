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
