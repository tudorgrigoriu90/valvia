// Offline, service-account-owned predecessor migration. No network, UI upload,
// host activation, actual release authorization or clinical approval import.
// This migration accepts the original deployed review schema only. A later
// schema needs its own independently reviewed migration, never a silent reset.
import { DatabaseSync } from 'node:sqlite';
import { lstatSync, readFileSync, realpathSync, existsSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { createHash } from 'node:crypto';
import { targetDigest } from '../code/manifest.mjs';
import { compareTargetCensuses, validateTargetCensus } from '../code/compare-target-censuses.mjs';
import { ReviewStore, payloadValid } from './review-store.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hash = (v) => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const negative = new Set(['changes', 'investigate', 'rejected']);
const MAX_BYTES = 64 * 1024 * 1024;
const sha = (filename) => createHash('sha256').update(readFileSync(filename)).digest('hex');
function privateParent(filename) {
  need(
    isAbsolute(filename) && realpathSync(dirname(filename)) === dirname(filename),
    'exact private database path required',
  );
  const dir = lstatSync(dirname(filename));
  need(
    dir.isDirectory() && !(dir.mode & 0o077) && (process.getuid === undefined || dir.uid === process.getuid()),
    'private service directory required',
  );
}
function sourceFile(filename, expected) {
  privateParent(filename);
  const s = lstatSync(filename);
  need(
    s.isFile() &&
      s.nlink === 1 &&
      !(s.mode & 0o077) &&
      s.size > 0 &&
      s.size <= MAX_BYTES &&
      (process.getuid === undefined || s.uid === process.getuid()),
    'unsafe predecessor database',
  );
  for (const ending of ['-wal', '-shm', '-journal'])
    need(!existsSync(filename + ending), 'predecessor must be stopped and checkpointed');
  need(hash(expected) && sha(filename) === expected, 'predecessor database checksum differs');
}
function context(census, expected) {
  validateTargetCensus(census);
  need(
    census.candidate === expected.candidate &&
      census.graphDigest === expected.graph &&
      census.stage === expected.stage &&
      census.revision === expected.revision &&
      /^[a-f0-9]{40}$/.test(census.sourceTree ?? '') &&
      census.sourceTree === expected.sourceTree,
    'candidate census binding differs',
  );
  return { candidate: census.candidate, graph: census.graphDigest, stage: census.stage, publicationEligible: false };
}
function replay(detail, prior, expected, target) {
  const stale =
    detail.candidate !== expected.candidate ||
    detail.graph !== expected.graph ||
    detail.digest !== target.digest ||
    detail.version !== prior.version;
  need(!stale || negative.has(detail.action), 'legacy database contains an unrecordable stale positive');
  const blocked = Boolean(prior.blocked || negative.has(detail.action));
  let status = prior.status;
  if (stale) status = 'quarantined';
  else if (negative.has(detail.action)) status = detail.action;
  else if (!prior.blocked && detail.action !== 'comment') status = detail.action;
  return {
    status: stale ? 409 : 200,
    disposition: status,
    version: prior.version + 1,
    blocked,
    publicationEligible: false,
  };
}
function verifyEvents(events, states, previous, targets) {
  const reconstructed = new Map();
  for (const row of events) {
    const p = JSON.parse(row.detail),
      target = targets.get(row.target);
    need(
      typeof row.actor === 'string' &&
        row.actor.length > 0 &&
        target &&
        payloadValid(p) &&
        p.target === row.target &&
        p.key === row.request_key &&
        targetDigest('provisional-review-event', p) === row.payload,
      'invalid legacy review event',
    );
    const prior = reconstructed.get(row.target) ?? { version: 0, status: 'pending', blocked: 0 };
    const result = replay(p, prior, previous, target);
    need(
      row.version === result.version &&
        targetDigest('legacy-event-result', JSON.parse(row.result)) === targetDigest('legacy-event-result', result),
      'legacy review result does not match replay',
    );
    reconstructed.set(row.target, {
      version: result.version,
      status: result.disposition,
      blocked: result.blocked ? 1 : 0,
    });
  }
  need(states.length === reconstructed.size, 'legacy target state count differs');
  for (const row of states) {
    const v = reconstructed.get(row.target);
    need(
      v && v.version === row.version && v.status === row.status && v.blocked === row.blocked,
      'legacy target state does not match history',
    );
  }
}
function readPredecessor(filename, expected, targets) {
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    need(db.prepare('PRAGMA quick_check').get().quick_check === 'ok', 'predecessor SQLite integrity check failed');
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all()
      .map((row) => row.name);
    need(
      JSON.stringify(tables) === JSON.stringify(['binding', 'review_event', 'target_state']),
      'legacy schema requires explicit independent migration',
    );
    need(
      db.prepare('SELECT context FROM binding WHERE singleton=1').get()?.context === JSON.stringify(expected),
      'predecessor binding differs',
    );
    const events = db.prepare('SELECT * FROM review_event ORDER BY target,version').all();
    const states = db.prepare('SELECT * FROM target_state ORDER BY target').all();
    verifyEvents(events, states, expected, targets);
    return { events, states };
  } finally {
    db.close();
  }
}
function migrateState(db, states, diff, current) {
  const unchanged = new Set(diff.unchanged);
  const insert = db.prepare('INSERT INTO target_state VALUES(?,?,?,?)');
  for (const row of states) {
    let status = row.status;
    if (current.has(row.target) && !unchanged.has(row.target)) status = row.blocked ? 'quarantined' : 'pending';
    insert.run(row.target, row.version, status, row.blocked);
  }
  const removed = db.prepare('INSERT INTO review_rotation_blocker VALUES(?,?)');
  for (const id of diff.removed) removed.run(id, 'removed-target-requires-disposition');
}
function copyHistory(db, previous, events, states, diff, current, receipt, rotationDigest) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const history = db.prepare('INSERT INTO review_event VALUES(?,?,?,?,?,?,?)');
    for (const row of events)
      history.run(row.actor, row.request_key, row.payload, row.target, row.version, row.detail, row.result);
    const targets = db.prepare('INSERT INTO review_previous_target VALUES(?,?)');
    for (const row of previous.values()) targets.run(row.id, row.digest);
    migrateState(db, states, diff, current);
    db.prepare('INSERT INTO review_rotation VALUES(1,?,?)').run(JSON.stringify(receipt), rotationDigest);
    need(
      db.prepare('SELECT count(*) AS n FROM review_event').get().n === events.length,
      'history import count mismatch',
    );
    db.exec('COMMIT');
  } catch (error) {
    if (db.isTransaction) db.exec('ROLLBACK');
    throw error;
  }
}
export function rotateReviewDatabase({
  sourceFilename,
  sourceSha256,
  destinationFilename,
  previousCensus,
  previousExpected,
  candidateCensus,
  candidateExpected,
}) {
  const from = context(previousCensus, previousExpected),
    to = context(candidateCensus, candidateExpected);
  const diff = compareTargetCensuses(previousCensus, candidateCensus);
  sourceFile(sourceFilename, sourceSha256);
  privateParent(destinationFilename);
  need(sourceFilename !== destinationFilename && !existsSync(destinationFilename), 'fresh successor database required');
  const previous = new Map(previousCensus.targets.filter((t) => t.required).map((t) => [t.id, t]));
  const current = new Set(candidateCensus.targets.filter((t) => t.required).map((t) => t.id));
  const { events, states } = readPredecessor(sourceFilename, from, previous);
  const receipt = {
    from,
    to,
    sourceSha256,
    sourceEvents: events.length,
    sourceStates: states.length,
    scopeDigest: targetDigest('rotation-scope-proposal', {
      added: diff.added,
      changed: diff.changed,
      propagated: diff.propagated,
      removed: diff.removed,
      unchanged: diff.unchanged,
    }),
    publicationEligible: false,
  };
  const rotationDigest = targetDigest('provisional-review-rotation', receipt);
  new ReviewStore({ filename: destinationFilename, census: candidateCensus, expected: candidateExpected }).close();
  const db = new DatabaseSync(destinationFilename);
  try {
    copyHistory(db, previous, events, states, diff, current, receipt, rotationDigest);
  } finally {
    db.close();
  }
  sourceFile(sourceFilename, sourceSha256);
  const verified = new ReviewStore({
    filename: destinationFilename,
    census: candidateCensus,
    expected: candidateExpected,
    expectedRotation: rotationDigest,
  });
  verified.close();
  return {
    rotationDigest,
    receipt,
    proposedChanged: diff.changed.length,
    proposedRemoved: diff.removed.length,
    unchanged: diff.unchanged.length,
    publicationEligible: false,
  };
}
