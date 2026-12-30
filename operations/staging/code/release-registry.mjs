// Local-only trusted gate rehearsal. No network, server endpoint, credential,
// publisher, or live approval. Independent trust keys must be configured
// outside candidate code; no real key or receipt is supplied by this package.
import { DatabaseSync } from 'node:sqlite';
import { verify, createPublicKey } from 'node:crypto';
import { targetDigest } from './manifest.mjs';
import { lstatSync, openSync, closeSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';

const roles = {
  ci: 'ci-reader',
  parity: 'parity-verifier',
  scope: 'scope-verifier',
  review: 'review-verifier',
  protection: 'release-admin',
  rollback: 'rollback-verifier',
  regression: 'regression-verifier',
};
const requiredKinds = Object.keys(roles);
const MAX_RECEIPT_MS = 60 * 60 * 1000;
const OWNER_MS = 5 * 60 * 1000;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hash = (v, size = 64) => typeof v === 'string' && v.length === size && /^[a-f0-9]+$/.test(v);
const id = (v) => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v);
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const digest = (kind, payload) => targetDigest(kind, payload);
export function candidateKey(c) {
  need(
    c?.kind === 'sealed-final-candidate' &&
      c.repository === 'tudorgrigoriu90/valvia' &&
      id(c.release) &&
      id(c.candidate) &&
      ['copy', 'standard', 'full'].includes(c.lane) &&
      ['revision', 'sourceTree', 'base', 'prHead'].every((k) => hash(c[k], 40)) &&
      [
        'stage',
        'production',
        'archiveSha256',
        'workflowDigest',
        'lockfile',
        'configuration',
        'scope',
        'lastGood',
      ].every((k) => hash(c[k])) &&
      c.stage !== c.production &&
      c.production !== c.lastGood &&
      positive(c.run) &&
      positive(c.attempt) &&
      positive(c.artifactId),
    'invalid sealed candidate',
  );
  const expected = [
    'kind',
    'repository',
    'release',
    'candidate',
    'lane',
    'revision',
    'sourceTree',
    'base',
    'prHead',
    'stage',
    'production',
    'archiveSha256',
    'workflowDigest',
    'lockfile',
    'configuration',
    'scope',
    'lastGood',
    'run',
    'attempt',
    'artifactId',
  ];
  need(
    Object.keys(c).length === expected.length && expected.every((k) => Object.hasOwn(c, k)),
    'unexpected candidate fields',
  );
  return digest('sealed-candidate', c);
}
function openPrivate(filename) {
  if (filename === ':memory:') return new DatabaseSync(filename);
  need(isAbsolute(filename) && realpathSync(dirname(filename)) === dirname(filename), 'private database path missing');
  const dir = lstatSync(dirname(filename));
  need(
    dir.isDirectory() && !(dir.mode & 0o077) && (process.getuid === undefined || dir.uid === process.getuid()),
    'private database directory required',
  );
  try {
    closeSync(openSync(filename, 'wx', 0o600));
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
  }
  const f = lstatSync(filename);
  need(
    f.isFile() && f.nlink === 1 && !(f.mode & 0o077) && (process.getuid === undefined || f.uid === process.getuid()),
    'unsafe database',
  );
  return new DatabaseSync(filename);
}
export function receiptDigest(receipt) {
  return digest('release-evidence-receipt', receipt);
}
function keyring(entries) {
  const map = new Map(),
    fingerprints = new Set();
  for (const entry of entries) {
    need(id(entry.id) && requiredKinds.includes(entry.kind) && !map.has(entry.id), 'invalid trusted verifier');
    const key = createPublicKey(entry.publicKey);
    need(key.asymmetricKeyType === 'ed25519', 'trusted Ed25519 verifier required');
    const fp = key.export({ type: 'spki', format: 'der' }).toString('base64');
    need(!fingerprints.has(fp), 'independent verifier keys required');
    fingerprints.add(fp);
    map.set(entry.id, { kind: entry.kind, key });
  }
  return map;
}
function negativeReceipt(r) {
  return r?.payload?.blocked === true && id(r.payload.reasonCode) && Object.keys(r.payload).length === 2;
}
function receiptValid(record, trust, candidate, now) {
  const { receipt: r, signature } = record;
  const verifier = trust.get(r?.issuer);
  need(
    !!verifier &&
      verifier.kind === r.kind &&
      r.candidateKey === candidateKey(candidate) &&
      id(r.nonce) &&
      positive(r.issuedAt) &&
      positive(r.expiresAt) &&
      r.issuedAt <= now &&
      r.expiresAt > r.issuedAt &&
      (r.expiresAt > now || negativeReceipt(r)) &&
      r.expiresAt - r.issuedAt <= MAX_RECEIPT_MS &&
      Object.keys(r).length === 8 &&
      r.version === 1 &&
      typeof signature === 'string' &&
      /^[A-Za-z0-9_-]{86}$/.test(signature) &&
      verify(null, Buffer.from(receiptDigest(r), 'hex'), verifier.key, Buffer.from(signature, 'base64url')),
    'untrusted, stale or wrong candidate receipt',
  );
  return r;
}
function regressionMatches(p, c) {
  const tests = ['focused-review'];
  if (c.lane !== 'copy') tests.push('affected-journeys', 'responsive-and-keyboard');
  if (c.lane === 'full')
    tests.push('cross-module-regression', 'clinical-impact', 'offline-update', 'second-browser', 'rollback-rehearsal');
  return (
    p.lane === c.lane &&
    hash(p.evidenceDigest) &&
    Array.isArray(p.passed) &&
    new Set(p.passed).size === p.passed.length &&
    tests.every((t) => p.passed.includes(t))
  );
}
function evidenceMatches(r, c) {
  const p = r.payload;
  need(p && typeof p === 'object', 'missing evidence payload');
  switch (r.kind) {
    case 'ci':
      return (
        p.revision === c.revision &&
        p.run === c.run &&
        p.attempt === c.attempt &&
        p.artifactId === c.artifactId &&
        p.archiveSha256 === c.archiveSha256 &&
        p.workflowDigest === c.workflowDigest &&
        positive(p.verifyId) &&
        positive(p.insightsId) &&
        positive(p.sonarId) &&
        r.expiresAt <= p.expiresAt &&
        p.publicationEligible === false
      );
    case 'scope':
      return (
        p.scope === c.scope &&
        hash(p.graph) &&
        positive(p.requiredCount) &&
        p.independentScopeVerified === true &&
        p.withdrawalsResolved === true
      );
    case 'review':
      return (
        p.scope === c.scope &&
        hash(p.graph) &&
        positive(p.requiredCount) &&
        hash(p.snapshot) &&
        p.ready === true &&
        p.blockers === 0 &&
        p.provisional === false
      );
    case 'parity':
      return (
        p.revision === c.revision &&
        p.stage === c.stage &&
        p.production === c.production &&
        p.configuration === c.configuration &&
        p.clinicalInputsEqual === true &&
        p.renderedFactsEqual === true &&
        p.artworkEqual === true &&
        p.unclassifiedDifferences === 0 &&
        p.stagingIsolation === true &&
        p.productionSmoke === true
      );
    case 'protection':
      return (
        p.revision === c.revision &&
        p.mainProtected === true &&
        p.ownerEnvironmentGate === true &&
        p.noRoutineBypass === true &&
        p.separateFrozenArtifactDeployment === true &&
        p.denialRehearsed === true &&
        p.workflowDigest === c.workflowDigest
      );
    case 'regression':
      return regressionMatches(p, c);
    case 'rollback':
      return (
        p.lastGood === c.lastGood &&
        p.archiveVerified === true &&
        p.rehearsalPassed === true &&
        p.incidentFreezeVerified === true
      );
    default:
      return false;
  }
}
function crossCheck(receipts, c) {
  const match = receipts.scope?.payload,
    review = receipts.review?.payload;
  return (
    !!match &&
    !!review &&
    match.graph === review.graph &&
    match.requiredCount === review.requiredCount &&
    match.scope === c.scope &&
    review.scope === c.scope
  );
}
export class ReleaseRegistry {
  #db;
  #trust;
  #owner;
  #clock;
  constructor({ filename = ':memory:', verifiers = [], ownerId, clock = Date.now }) {
    need(id(ownerId), 'explicit trusted owner required');
    this.#owner = ownerId;
    this.#trust = keyring(verifiers);
    this.#clock = clock;
    this.#db = openPrivate(filename);
    this.#db.exec(`PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF; PRAGMA max_page_count=16384;
      CREATE TABLE IF NOT EXISTS candidate(singleton INTEGER PRIMARY KEY CHECK(singleton=1), body TEXT NOT NULL, version INTEGER NOT NULL, blocked INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS receipt(nonce TEXT PRIMARY KEY, kind TEXT NOT NULL, body TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS confirmation(singleton INTEGER PRIMARY KEY CHECK(singleton=1), body TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS incident(id TEXT PRIMARY KEY, reason TEXT NOT NULL) STRICT;
      CREATE TRIGGER IF NOT EXISTS immutable_receipt_update BEFORE UPDATE ON receipt BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_receipt_delete BEFORE DELETE ON receipt BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_incident_update BEFORE UPDATE ON incident BEGIN SELECT RAISE(ABORT,'immutable incident'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_incident_delete BEFORE DELETE ON incident BEGIN SELECT RAISE(ABORT,'immutable incident'); END;`);
  }
  close() {
    this.#db.close();
  }
  #atomic(fn) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.#db.exec('COMMIT');
      return result;
    } catch (e) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK');
      throw e;
    }
  }
  freeze(candidate) {
    candidateKey(candidate);
    return this.#atomic(() => {
      need(
        !this.#db.prepare('SELECT singleton FROM candidate').get(),
        'registry already bound; new registry requires reconciliation',
      );
      this.#db.prepare('INSERT INTO candidate VALUES(1,?,0,0)').run(JSON.stringify(candidate));
      return this.#status();
    });
  }
  #row() {
    const row = this.#db.prepare('SELECT body,version,blocked FROM candidate WHERE singleton=1').get();
    need(row, 'no sealed candidate');
    return { ...row, candidate: JSON.parse(row.body) };
  }
  #invalidate() {
    this.#db.exec('UPDATE candidate SET version=version+1 WHERE singleton=1; DELETE FROM confirmation;');
  }
  accept(record) {
    return this.#atomic(() => {
      const { candidate } = this.#row();
      const r = receiptValid(record, this.#trust, candidate, this.#clock());
      const negative = negativeReceipt(r);
      if (!negative) {
        need(evidenceMatches(r, candidate), 'receipt does not prove required evidence');
        if (r.kind === 'protection')
          need(r.payload.ownerId === this.#owner, 'protection gate is not tied to trusted owner');
        const prior = this.#db.prepare('SELECT body FROM receipt WHERE kind=? ORDER BY rowid DESC LIMIT 1').get(r.kind);
        need(
          !prior || JSON.parse(prior.body).receipt.issuedAt <= r.issuedAt,
          'older observation may not replace newer evidence',
        );
      }
      need(!this.#db.prepare('SELECT nonce FROM receipt WHERE nonce=?').get(r.nonce), 'replayed receipt');
      this.#db.prepare('INSERT INTO receipt VALUES(?,?,?)').run(r.nonce, r.kind, JSON.stringify(record));
      if (negative) this.#db.exec('UPDATE candidate SET blocked=1 WHERE singleton=1;');
      this.#invalidate();
      return this.#status();
    });
  }
  #status() {
    const row = this.#row(),
      now = this.#clock(),
      receipts = {};
    for (const entry of this.#db.prepare('SELECT body FROM receipt ORDER BY rowid DESC').all()) {
      const record = JSON.parse(entry.body);
      if (Object.hasOwn(receipts, record.receipt.kind)) continue;
      try {
        const r = receiptValid(record, this.#trust, row.candidate, now);
        receipts[r.kind] = !negativeReceipt(r) && evidenceMatches(r, row.candidate) ? r : null;
      } catch {
        // Latest evidence of a kind is invalid, expired or no longer trusted.
        // Never silently fall back to an older passing observation.
        receipts[record.receipt.kind] = null;
      }
    }
    const missing = requiredKinds.filter((k) => !receipts[k]);
    if (!missing.length && !crossCheck(receipts, row.candidate)) missing.push('review-scope-mismatch');
    const ready = !row.blocked && missing.length === 0;
    const snapshot = ready
      ? digest('owner-review-snapshot', {
          candidate: row.candidate,
          version: row.version,
          receipts: requiredKinds.map((k) => receiptDigest(receipts[k])),
        })
      : null;
    const stored = this.#db.prepare('SELECT body FROM confirmation WHERE singleton=1').get();
    const confirm = stored ? JSON.parse(stored.body) : null;
    return {
      candidate: row.candidate,
      version: row.version,
      blocked: !!row.blocked,
      missing,
      ready,
      snapshot,
      confirmCurrent: !!(
        ready &&
        confirm?.snapshot === snapshot &&
        confirm.owner === this.#owner &&
        confirm.expiresAt > now
      ),
      publicationEligible: false,
    };
  }
  status() {
    return this.#atomic(() => this.#status());
  }
  reportConcern(key, reason, actor) {
    need(
      id(key) &&
        typeof reason === 'string' &&
        reason.trim().length > 0 &&
        reason.length <= 1000 &&
        actor?.role === 'owner' &&
        actor.id === this.#owner,
      'authenticated owner concern required',
    );
    return this.#atomic(() => {
      this.#row();
      this.#db.prepare('INSERT INTO incident VALUES(?,?)').run(key, reason);
      this.#db.exec('UPDATE candidate SET blocked=1 WHERE singleton=1;');
      this.#invalidate();
      return this.#status();
    });
  }
  confirm(snapshot, actor) {
    need(actor?.role === 'owner' && actor.id === this.#owner, 'authenticated owner required');
    return this.#atomic(() => {
      const current = this.#status();
      need(current.ready && snapshot === current.snapshot, 'candidate or proof snapshot no longer current');
      this.#db.prepare('INSERT OR REPLACE INTO confirmation VALUES(1,?)').run(
        JSON.stringify({
          owner: actor.id,
          snapshot,
          expiresAt: this.#clock() + OWNER_MS,
        }),
      );
      return this.#status();
    });
  }
  // Explicit local rehearsal, not a deploy grant. Consume the same exact
  // owner confirmation atomically after rechecking current proof and incident
  // state. No action outside this private registry is possible here.
  rehearseDispatch({ snapshot, run, attempt, artifactId, archiveSha256, reviewSnapshot }) {
    return this.#atomic(() => {
      const current = this.#status();
      const c = current.candidate;
      const latest = this.#db.prepare("SELECT body FROM receipt WHERE kind='review' ORDER BY rowid DESC LIMIT 1").get();
      need(
        current.confirmCurrent &&
          snapshot === current.snapshot &&
          run === c.run &&
          attempt === c.attempt &&
          artifactId === c.artifactId &&
          archiveSha256 === c.archiveSha256 &&
          latest &&
          JSON.parse(latest.body).receipt.payload.snapshot === reviewSnapshot,
        'owner clearance, artifact or review snapshot changed',
      );
      this.#db.exec('DELETE FROM confirmation; UPDATE candidate SET version=version+1 WHERE singleton=1;');
      return {
        simulation: true,
        wouldDispatch: c.candidate,
        archiveSha256: c.archiveSha256,
        publicationEligible: false,
      };
    });
  }
  // The actual production publisher must independently validate current GitHub,
  // reviewer and incident state while holding the final lock. This prototype
  // intentionally has no dispatch method, no Pages credential, and no authority.
}
