// Fixed offline owner-authorized policy-v3 migration entry point. Run only
// under the isolated staging service account, with the original service
// stopped and exact pending root-owned candidate files prepared. No network,
// user-provided filenames, note export, activation or publication.
import { lstatSync, readFileSync } from 'node:fs';
import { verifyManifest } from '../code/manifest.mjs';
import { baseline } from '../code/build-local.mjs';
import { verifyReviewBinding, verifyRotationBinding } from './server.mjs';
import { rotateReviewDatabase } from './review-rotation.mjs';

const config = '/etc/valvia-staging';
const oldStage = '/srv/valvia-staging/site';
const pendingStage = '/srv/valvia-staging/site-policy-v3-pending';
const state = '/var/lib/valvia-staging-review';
const oldCandidate = {
  candidate: 'review-baseline-5f4f178f',
  stage: '0e7d83cacdc76f7f47e6c3953db7a1921358107394c9caef035d72846025ac36',
  graph: '05260ba29c9f61f74e6a2ecc557c052be6a3e475f3e68ae3ac5cfee7c94f4552',
};
const newCandidate = {
  candidate: 'review-baseline-5f4f178f-policy-v3',
  stage: '99cdb6787fbd68b930df2906569ebd9f556755ea48fcd2558fd0092b972268b9',
  graph: '4cd5dee35d721fb5fb86deab68a46e7999102297d47c91e860aed057c5c128cb',
};
function rootDirectory(path) {
  const s = lstatSync(path);
  if (!s.isDirectory() || s.uid !== 0 || (s.mode & 0o022) !== 0) throw Error('untrusted root directory');
}
function rootBytes(path, limit) {
  const s = lstatSync(path);
  if (!s.isFile() || s.uid !== 0 || s.nlink !== 1 || (s.mode & 0o027) !== 0 || s.size > limit)
    throw Error('untrusted root file');
  return readFileSync(path);
}
function candidate(directory, tree, expected) {
  rootDirectory(directory);
  rootDirectory(tree);
  const record = JSON.parse(rootBytes(directory + '/candidate.json', 1048576).toString('utf8'));
  const binding = JSON.parse(rootBytes(directory + '/review-binding.json', 16384).toString('utf8'));
  const census = verifyReviewBinding(record, binding, rootBytes(directory + '/review-census.json', 8 * 1024 * 1024));
  if (
    record.kind !== 'private-preview' ||
    record.simulation !== false ||
    record.provisionalReview !== true ||
    record.published !== false ||
    record.publicationAuthorized !== false ||
    record.publicationEligible !== false ||
    record.baseline !== baseline ||
    record.candidate !== expected.candidate ||
    record.manifest.digest !== expected.stage ||
    binding.graph !== expected.graph
  )
    throw Error('unexpected exact candidate');
  verifyManifest(tree, expected.stage);
  return { record, binding, census };
}
try {
  if (process.argv.length !== 3 || !process.getuid || process.getuid() === 0 || !/^[a-f0-9]{64}$/.test(process.argv[2]))
    throw Error('isolated operator and exact predecessor checksum required');
  const old = candidate(config, oldStage, oldCandidate),
    next = candidate(config + '/policy-v3-pending', pendingStage, newCandidate);
  const rotated = rotateReviewDatabase({
    sourceFilename: state + '/review.sqlite',
    sourceSha256: process.argv[2],
    destinationFilename: state + '/review-policy-v3.sqlite',
    previousCensus: old.census,
    previousExpected: old.binding,
    candidateCensus: next.census,
    candidateExpected: next.binding,
  });
  const rotation = { from: rotated.receipt.from, to: rotated.receipt.to, receiptDigest: rotated.rotationDigest };
  verifyRotationBinding(next.record, next.binding, rotation);
  process.stdout.write(
    JSON.stringify({
      rotation,
      sourceEvents: rotated.receipt.sourceEvents,
      sourceStates: rotated.receipt.sourceStates,
      unchangedTargets: rotated.unchanged,
      proposedChanged: rotated.proposedChanged,
      proposedRemoved: rotated.proposedRemoved,
      publicationEligible: false,
    }) + '\n',
  );
} catch {
  // Review records contain private notes; never include underlying exception
  // content or database rows in logs or in the caller's terminal output.
  process.stderr.write('Private successor migration refused; predecessor remains authoritative\n');
  process.exitCode = 1;
}
