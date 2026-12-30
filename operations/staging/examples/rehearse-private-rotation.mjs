// Local-only, exact archive rehearsal with invented review events/sessions.
// Never materialize or open the hosted owner's real review database here.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { request } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { ReviewStore } from '../hosted/review-store.mjs';
import { rotateReviewDatabase } from '../hosted/review-rotation.mjs';
import { verifyReviewBinding, verifyRotationBinding } from '../hosted/server.mjs';
import { gateway } from '../hosted/gateway.mjs';
import { Sessions, cookies } from '../hosted/sessions.mjs';
import { origin, issuer } from '../hosted/google.mjs';
import { staticSnapshot } from '../code/static-fixture.mjs';
import { verifyManifest } from '../code/manifest.mjs';

const [oldPath, newPath] = process.argv.slice(2);
assert.ok(oldPath && newPath, 'two exact local private archive directories required');
function candidate(path) {
  const root = resolve(path),
    record = JSON.parse(readFileSync(join(root, 'stage-record.json'), 'utf8'));
  const binding = JSON.parse(readFileSync(join(root, 'review-binding.json'), 'utf8'));
  const census = verifyReviewBinding(record, binding, readFileSync(join(root, 'target-census.json')));
  assert.equal(record.publicationAuthorized, false);
  assert.equal(census.publicationEligible, false);
  verifyManifest(join(root, 'staging-only'), record.manifest.digest);
  return { root, record, binding, census };
}
const old = candidate(oldPath),
  next = candidate(newPath);
const dir = mkdtempSync(join(tmpdir(), 'valvia-exact-rotation-'));
chmodSync(dir, 0o700);
const sourceFilename = join(dir, 'legacy-fixture.sqlite'),
  destinationFilename = join(dir, 'successor-fixture.sqlite');
const actor = { id: 'synthetic-local-owner', role: 'owner' };
const pick = (route, anchor) => old.census.targets.find((t) => t.required && t.route === route && t.anchor === anchor);
const team = pick('/about/', 'team'),
  privacy = pick('/privacy/', 'main'),
  concern = pick('/privacy/', 'hosting');
assert.ok(team && privacy && concern);
const priorEvent = (t, key, action, version = 0) => ({
  candidate: old.census.candidate,
  graph: old.census.graphDigest,
  digest: t.digest,
  target: t.id,
  version,
  key: 'synthetic-fixture-key-' + key,
  action,
  note: 'Synthetic rotation rehearsal, no clinical approval',
});
let server, store;
function call(path, { session, method = 'GET', body, csrf, wrongOrigin = false } = {}) {
  return new Promise((ok, fail) => {
    const headers = { host: new URL(origin).host, 'x-forwarded-proto': 'https', accept: 'text/html, application/json' };
    if (session) headers.cookie = cookies.session + '=' + session;
    if (body) {
      headers['content-type'] = 'application/json';
      headers.origin = wrongOrigin ? 'https://fixture.invalid' : origin;
      headers['x-review-csrf'] = csrf;
    }
    const r = request({ hostname: '127.0.0.1', port: server.address().port, path, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => ok({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
    });
    r.on('error', fail);
    r.end(body ? JSON.stringify(body) : undefined);
  });
}
try {
  const legacy = new ReviewStore({ filename: sourceFilename, census: old.census, expected: old.binding });
  legacy.submit(priorEvent(team, '0001', 'reviewed'), actor);
  legacy.submit(priorEvent(privacy, '0002', 'reviewed'), actor);
  legacy.submit(priorEvent(concern, '0003', 'investigate'), actor);
  legacy.close();
  const fixtureDb = new DatabaseSync(sourceFilename);
  fixtureDb.exec(
    'DROP TABLE review_event_time; DROP TABLE review_rotation; DROP TABLE review_previous_target; DROP TABLE review_rotation_blocker;',
  );
  fixtureDb.close();
  const sourceSha256 = createHash('sha256').update(readFileSync(sourceFilename)).digest('hex');
  const rotated = rotateReviewDatabase({
    sourceFilename,
    sourceSha256,
    destinationFilename,
    previousCensus: old.census,
    previousExpected: old.binding,
    candidateCensus: next.census,
    candidateExpected: next.binding,
  });
  const expectedRotation = verifyRotationBinding(next.record, next.binding, {
    from: rotated.receipt.from,
    to: rotated.receipt.to,
    receiptDigest: rotated.rotationDigest,
  });
  store = new ReviewStore({
    filename: destinationFilename,
    census: next.census,
    expected: next.binding,
    expectedRotation,
  });
  const files = staticSnapshot(join(next.root, 'staging-only'), next.record.manifest.digest),
    sessions = new Sessions();
  const ownerId = sessions.create({ issuer, subject: actor.id, email: 'synthetic-owner@example.invalid' }),
    viewerId = sessions.create({ issuer, subject: 'synthetic-viewer', email: 'synthetic-viewer@example.invalid' });
  server = gateway({
    files,
    sessions,
    review: store,
    provider: {
      authorization() {
        throw Error('no real OAuth');
      },
      exchange() {
        throw Error('no real OAuth');
      },
    },
    member: (i) => ({ id: i.subject, role: i.subject === actor.id ? 'owner' : 'viewer' }),
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  assert.equal((await call('/privacy/')).status, 401);
  assert.equal((await call('/_review/page?route=%2Fprivacy%2F', { session: viewerId })).status, 403);
  const page = await call('/privacy/', { session: ownerId });
  assert.equal(page.status, 200);
  assert.match(page.body, /private staging service is hosted by UpCloud/);
  const about = JSON.parse((await call('/_review/page?route=%2Fabout%2F', { session: ownerId })).body);
  assert.equal(about.targets.find((t) => t.id === team.id).status, 'reviewed');
  const policy = JSON.parse((await call('/_review/page?route=%2Fprivacy%2F', { session: ownerId })).body);
  assert.equal(policy.targets.find((t) => t.id === privacy.id).status, 'pending');
  assert.equal(policy.targets.find((t) => t.id === concern.id).blocked, 1);
  const hist = JSON.parse(
    (await call('/_review/history?target=' + encodeURIComponent(team.id), { session: ownerId })).body,
  );
  assert.equal(hist.entries[0].candidate, old.census.candidate);
  assert.equal(hist.entries[0].recordedAt, null);
  const t = policy.targets.find((t) => t.id === privacy.id);
  const body = {
    candidate: policy.candidate,
    graph: policy.graph,
    digest: t.digest,
    target: t.id,
    version: t.version,
    key: 'synthetic-fixture-key-0004',
    action: 'comment',
    note: 'New synthetic provisional comment',
  };
  assert.equal(
    (await call('/_review/decision', { session: ownerId, method: 'POST', body, csrf: policy.csrf, wrongOrigin: true }))
      .status,
    403,
  );
  assert.equal(
    (await call('/_review/decision', { session: ownerId, method: 'POST', body, csrf: policy.csrf })).status,
    200,
  );
  const newer = JSON.parse(
    (await call('/_review/history?target=' + encodeURIComponent(privacy.id), { session: ownerId })).body,
  );
  assert.ok(Number.isSafeInteger(newer.entries[0].recordedAt));
  assert.equal(newer.entries[0].candidate, next.census.candidate);
  const late = await call('/_review/decision', {
    session: ownerId,
    method: 'POST',
    body: priorEvent(privacy, '0005', 'investigate', 1),
    csrf: policy.csrf,
  });
  assert.equal(late.status, 409);
  assert.equal(JSON.parse(late.body).blocked, true);
  assert.equal(createHash('sha256').update(readFileSync(sourceFilename)).digest('hex'), sourceSha256);
  process.stdout.write(
    JSON.stringify({
      simulation: true,
      publicationEligible: false,
      actualTrees: [old.record.manifest.digest, next.record.manifest.digest],
      oldHistoryPreserved: true,
      changedScopeReset: true,
      stickyBlockPreserved: true,
      lateNegativeQuarantined: true,
      newTimestamp: true,
      anonymousDenied: true,
      viewerDenied: true,
      csrfDenied: true,
      unchangedTargets: rotated.unchanged,
      changedTargets: rotated.proposedChanged,
    }) + '\n',
  );
} finally {
  if (server) await new Promise((r) => server.close(r));
  store?.close();
  rmSync(dir, { recursive: true, force: true });
}
