// Real UpCloud preview entry point. Fixed private paths; no caller-supplied
// executables, filenames, fake identity provider, deploy keys, or release API.
import { readFileSync, lstatSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { GoogleProvider } from './google.mjs';
import { gateway } from './gateway.mjs';
import { loadRoster, allowedMember } from './allowlist.mjs';
import { staticSnapshot } from '../code/static-fixture.mjs';
import { inspectStage } from '../code/inspect-stage.mjs';
import { baseline } from '../code/build-local.mjs';

const config = '/etc/valvia-staging';
const stage = '/srv/valvia-staging/site';
const roster = config + '/members.json';
function readTrustedRootFile(path, maxBytes) {
  const s = lstatSync(path);
  if (!s.isFile() || s.nlink !== 1 || s.uid !== 0 || (s.mode & 0o027) !== 0 || s.size > maxBytes)
    throw new Error('Untrusted configuration file');
  return readFileSync(path);
}
function rootFile(path, maxBytes) {
  return JSON.parse(readTrustedRootFile(path, maxBytes).toString('utf8'));
}
function trustedDirectory(path) {
  const s = lstatSync(path);
  if (!s.isDirectory() || s.uid !== 0 || (s.mode & 0o022) !== 0) throw new Error('Untrusted private directory');
}
export function verifyReviewBinding(record, binding, bytes) {
  if (
    binding.candidate !== record.candidate ||
    binding.stage !== record.manifest.digest ||
    binding.revision !== baseline ||
    binding.sourceTree !== record.sourceTree ||
    createHash('sha256').update(bytes).digest('hex') !== binding.censusSha256
  )
    throw new Error('Review binding differs from verified configuration');
  const census = JSON.parse(bytes.toString('utf8'));
  if (census.sourceTree !== binding.sourceTree) throw new Error('Review source tree mismatch');
  return census;
}
const rotationCandidate = 'review-baseline-' + baseline.slice(0, 8) + '-policy-v3';
const hex = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
function contextShape(context) {
  return (
    context &&
    Object.keys(context).length === 4 &&
    typeof context.candidate === 'string' &&
    hex(context.graph) &&
    hex(context.stage) &&
    context.publicationEligible === false
  );
}
// The separately authorized operator must create this root-owned record from
// the exact stopped predecessor and the verified local successor migration.
// This fixed policy successor is not a general upload/activation mechanism.
export function verifyRotationBinding(record, binding, rotation) {
  if (
    !rotation ||
    Object.keys(rotation).length !== 3 ||
    !contextShape(rotation.from) ||
    !contextShape(rotation.to) ||
    rotation.from.candidate !== 'review-baseline-' + baseline.slice(0, 8) ||
    rotation.to.candidate !== rotationCandidate ||
    rotation.to.candidate !== record.candidate ||
    rotation.to.candidate !== binding.candidate ||
    rotation.to.stage !== record.manifest.digest ||
    rotation.to.stage !== binding.stage ||
    rotation.to.graph !== binding.graph ||
    rotation.from.stage === rotation.to.stage ||
    !hex(rotation.receiptDigest)
  )
    throw new Error('Untrusted private rotation binding');
  return rotation.receiptDigest;
}
function initializeReview(createReview, record, policyRotation, createWorkspace) {
  const binding = rootFile(config + '/review-binding.json', 16384);
  const bytes = readTrustedRootFile(config + '/review-census.json', 8 * 1024 * 1024);
  const expectedRotation = policyRotation
    ? verifyRotationBinding(record, binding, rootFile(config + '/review-rotation.json', 16384))
    : undefined;
  const census = verifyReviewBinding(record, binding, bytes);
  const review = createReview({ census, expected: binding, expectedRotation });
  if (!createWorkspace) return { review };
  const catalog = rootFile(config + '/workspace.json', 262144);
  const art = readTrustedRootFile(config + '/workspace-art.json', 786432);
  const workspace = createWorkspace({ review, census, expected: binding, catalog, art });
  return { review, workspace };
}

export function start({ createReview, policyRotation = false, createWorkspace } = {}) {
  if (createWorkspace && !createReview) throw new Error('Workspace requires review mode');
  if (policyRotation && !createReview) throw new Error('Review rotation requires separate review entry point');
  trustedDirectory(config);
  trustedDirectory(stage);
  if (process.argv.length !== 2) throw new Error('Unexpected arguments');
  const oauth = rootFile(config + '/oauth.json', 16384);
  const record = rootFile(config + '/candidate.json', 1048576);
  const report = inspectStage(stage);
  const originalCandidate = (createReview ? 'review-baseline-' : 'baseline-') + baseline.slice(0, 8);
  const expectedCandidate = policyRotation ? rotationCandidate : originalCandidate;
  if (
    record.kind !== 'private-preview' ||
    record.simulation !== false ||
    record.published !== false ||
    record.publicationAuthorized !== false ||
    record.baseline !== baseline ||
    record.candidate !== expectedCandidate ||
    (createReview
      ? record.provisionalReview !== true || record.publicationEligible !== false
      : record.provisionalReview === true) ||
    !/^[a-f0-9]{64}$/.test(record.manifest?.digest ?? '') ||
    !report.ok ||
    report.candidate !== record.candidate ||
    report.files !== record.manifest.files.length
  )
    throw new Error('Real baseline candidate refused');
  const files = staticSnapshot(stage, record.manifest.digest);
  const provider = new GoogleProvider({ clientId: oauth.web?.client_id, clientSecret: oauth.web?.client_secret });
  if (
    oauth.web?.redirect_uris?.length !== 1 ||
    oauth.web.redirect_uris[0] !== 'https://staging.valvia-echo.se/auth/callback'
  )
    throw new Error('Wrong staging-only OAuth callback');
  const member = (identity) => {
    rootFile(roster, 16384); // ownership and mode fail closed on every request
    return allowedMember(loadRoster(roster), identity);
  };
  const mayEnroll = (email) => {
    const pending = rootFile(config + '/enrollment.json', 16384);
    if (
      !Array.isArray(pending) ||
      pending.length > 32 ||
      !pending.every((e) => typeof e === 'string' && e.endsWith('@gmail.com'))
    )
      return false;
    return pending.includes(email);
  };
  loadRoster(roster);
  const { review, workspace } = createReview
    ? initializeReview(createReview, record, policyRotation, createWorkspace)
    : {};
  const server = gateway({ provider, member, mayEnroll, files, review, workspace });
  server.on('error', () => {
    process.stderr.write('Staging listener failed\n');
    process.exitCode = 1;
  });
  server.listen(7402, '127.0.0.1', () =>
    process.stdout.write(
      (review ? 'Private provisional review ready' : 'Private baseline preview ready') + '; publication disabled\n',
    ),
  );
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    start();
  } catch {
    process.stderr.write('Private staging refused unsafe configuration or candidate\n');
    process.exitCode = 1;
  }
}
