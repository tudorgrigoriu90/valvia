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
  transport: 'transport-verifier',
};
const requiredKinds = Object.keys(roles);
const MAX_RECEIPT_MS = 60 * 60 * 1000;
const OWNER_MS = 5 * 60 * 1000;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hash = (v, size = 64) => typeof v === 'string' && v.length === size && /^[a-f0-9]+$/.test(v);
const id = (v) => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v);
const incidentId = (v) => typeof v === 'string' && /^(?:owner|signed):[A-Za-z0-9][A-Za-z0-9._:-]{0,95}$/.test(v);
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
        positive(p.stagingId) &&
        p.publicTreeDigest === c.production &&
        hash(p.tarSha256) &&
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
        p.workflowDigest === c.workflowDigest &&
        hash(p.publisherWorkflowDigest) &&
        p.publisherWorkflowDigest !== p.workflowDigest
      );
    case 'regression':
      return regressionMatches(p, c);
    case 'transport':
      return transportMatches(p, c, r.expiresAt);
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
function transportMatches(p, c, expiry) {
  return (
    p.repositoryId === 1443394608 &&
    p.revision === c.revision &&
    p.sourceRun === c.run &&
    p.sourceAttempt === c.attempt &&
    p.sourceArtifactId === c.artifactId &&
    p.sourceArchiveSha256 === c.archiveSha256 &&
    p.production === c.production &&
    positive(p.publisherRun) &&
    p.publisherRun !== c.run &&
    p.publisherAttempt === 1 &&
    positive(p.publisherJobId) &&
    positive(p.transportArtifactId) &&
    p.transportArtifactId !== c.artifactId &&
    ['tarSha256', 'transportArchiveSha256', 'publisherWorkflowDigest'].every((k) => hash(p[k])) &&
    positive(p.expiresAt) &&
    positive(p.sourceExpiresAt) &&
    expiry <= p.expiresAt &&
    expiry <= p.sourceExpiresAt &&
    p.exactTarVerified === true &&
    p.publicationEligible === false
  );
}
function actorSet(values) {
  need(Array.isArray(values) && values.every(id) && new Set(values).size === values.length, 'invalid trusted actors');
  return new Set(values);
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
  #engineers;
  #reviewers;
  constructor({
    filename = ':memory:',
    verifiers = [],
    ownerId,
    clock = Date.now,
    engineerIds = [],
    reviewerIds = [],
  }) {
    need(id(ownerId), 'explicit trusted owner required');
    this.#owner = ownerId;
    this.#trust = keyring(verifiers);
    this.#clock = clock;
    this.#engineers = actorSet(engineerIds);
    this.#reviewers = actorSet(reviewerIds);
    need(
      !this.#engineers.has(ownerId) && [...this.#engineers].every((v) => !this.#reviewers.has(v)),
      'independent remediation actors required',
    );
    this.#db = openPrivate(filename);
    const version = this.#db.prepare('PRAGMA user_version').get().user_version;
    const existing = this.#db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
      .all();
    const requiredTables = [
      'candidate_history',
      'candidate',
      'receipt',
      'confirmation',
      'incident',
      'remediation',
      'resolution',
      'dispatch_attempt',
    ];
    const names = new Set(existing.map((row) => row.name));
    const knownV3 =
      version === 3 && names.size === requiredTables.length && requiredTables.every((name) => names.has(name));
    if (!knownV3 && (version !== 0 || existing.length)) {
      this.#db.close();
      throw new Error('registry schema requires explicit reconciliation');
    }
    this.#db.exec(`PRAGMA synchronous=FULL; PRAGMA trusted_schema=OFF; PRAGMA max_page_count=16384;
      PRAGMA foreign_keys=ON; PRAGMA busy_timeout=2500;
      CREATE TABLE IF NOT EXISTS candidate_history(seq INTEGER PRIMARY KEY, key TEXT UNIQUE NOT NULL, identity TEXT UNIQUE NOT NULL, body TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS candidate(singleton INTEGER PRIMARY KEY CHECK(singleton=1), key TEXT NOT NULL REFERENCES candidate_history(key), version INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS receipt(nonce TEXT PRIMARY KEY, candidateKey TEXT NOT NULL REFERENCES candidate_history(key), kind TEXT NOT NULL, body TEXT NOT NULL) STRICT;
      CREATE INDEX IF NOT EXISTS receipt_scope ON receipt(candidateKey,kind);
      CREATE TRIGGER IF NOT EXISTS immutable_candidate_update BEFORE UPDATE ON candidate_history BEGIN SELECT RAISE(ABORT,'immutable candidate'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_candidate_delete BEFORE DELETE ON candidate_history BEGIN SELECT RAISE(ABORT,'immutable candidate'); END;
      CREATE TABLE IF NOT EXISTS confirmation(singleton INTEGER PRIMARY KEY CHECK(singleton=1), body TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS incident(id TEXT PRIMARY KEY, candidateKey TEXT NOT NULL REFERENCES candidate_history(key), reason TEXT NOT NULL, issuer TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS remediation(id TEXT PRIMARY KEY, incident TEXT NOT NULL REFERENCES incident(id), candidateKey TEXT NOT NULL REFERENCES candidate_history(key), engineer TEXT NOT NULL, evidence TEXT NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS resolution(incident TEXT PRIMARY KEY REFERENCES incident(id), proposal TEXT UNIQUE NOT NULL REFERENCES remediation(id), reviewer TEXT NOT NULL, evidence TEXT NOT NULL) STRICT;
      CREATE TRIGGER IF NOT EXISTS immutable_remediation_update BEFORE UPDATE ON remediation BEGIN SELECT RAISE(ABORT,'immutable remediation'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_remediation_delete BEFORE DELETE ON remediation BEGIN SELECT RAISE(ABORT,'immutable remediation'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_resolution_update BEFORE UPDATE ON resolution BEGIN SELECT RAISE(ABORT,'immutable resolution'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_resolution_delete BEFORE DELETE ON resolution BEGIN SELECT RAISE(ABORT,'immutable resolution'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_receipt_update BEFORE UPDATE ON receipt BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_receipt_delete BEFORE DELETE ON receipt BEGIN SELECT RAISE(ABORT,'immutable receipt'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_incident_update BEFORE UPDATE ON incident BEGIN SELECT RAISE(ABORT,'immutable incident'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_incident_delete BEFORE DELETE ON incident BEGIN SELECT RAISE(ABORT,'immutable incident'); END;
      CREATE TABLE IF NOT EXISTS dispatch_attempt(run INTEGER PRIMARY KEY, job INTEGER NOT NULL, candidateKey TEXT NOT NULL REFERENCES candidate_history(key), snapshot TEXT NOT NULL) STRICT;
      CREATE TRIGGER IF NOT EXISTS immutable_dispatch_update BEFORE UPDATE ON dispatch_attempt BEGIN SELECT RAISE(ABORT,'immutable dispatch'); END;
      CREATE TRIGGER IF NOT EXISTS immutable_dispatch_delete BEFORE DELETE ON dispatch_attempt BEGIN SELECT RAISE(ABORT,'immutable dispatch'); END;
      PRAGMA user_version=3;`);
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
    const key = candidateKey(candidate);
    return this.#atomic(() => {
      need(
        !this.#db.prepare('SELECT singleton FROM candidate').get() &&
          !this.#db.prepare('SELECT key FROM candidate_history LIMIT 1').get(),
        'registry already bound; new registry requires reconciliation',
      );
      this.#db
        .prepare('INSERT INTO candidate_history(key,identity,body) VALUES(?,?,?)')
        .run(key, candidate.candidate, JSON.stringify(candidate));
      this.#db.prepare('INSERT INTO candidate VALUES(1,?,0)').run(key);
      return this.#status();
    });
  }
  #row() {
    const row = this.#db
      .prepare('SELECT h.body,c.key,c.version FROM candidate c JOIN candidate_history h USING(key) WHERE c.singleton=1')
      .get();
    need(row, 'no sealed candidate');
    return { ...row, candidate: JSON.parse(row.body) };
  }
  #invalidate() {
    this.#db.exec('UPDATE candidate SET version=version+1 WHERE singleton=1; DELETE FROM confirmation;');
  }
  #unresolved() {
    return this.#db
      .prepare(
        'SELECT i.id FROM incident i LEFT JOIN resolution r ON r.incident=i.id WHERE r.incident IS NULL ORDER BY i.id',
      )
      .all()
      .map((v) => v.id);
  }
  #incidentSnapshot() {
    const incidents = this.#db
      .prepare('SELECT * FROM incident ORDER BY id')
      .all()
      .map((row) => ({ ...row }));
    const proposals = this.#db
      .prepare('SELECT * FROM remediation ORDER BY id')
      .all()
      .map((row) => ({ ...row }));
    const resolutions = this.#db
      .prepare('SELECT * FROM resolution ORDER BY incident')
      .all()
      .map((row) => ({ ...row }));
    return digest('incident-snapshot', { incidents, proposals, resolutions });
  }
  rotate(candidate, actor) {
    need(actor?.role === 'engineer' && this.#engineers.has(actor.id), 'trusted engineer required for rotation');
    const key = candidateKey(candidate);
    return this.#atomic(() => {
      const prior = this.#row();
      need(candidate.lastGood === prior.candidate.lastGood, 'last-good change requires independent live verification');
      need(this.#unresolved().length === 0 || candidate.lane === 'full', 'unresolved incident requires full lane');
      this.#db
        .prepare('INSERT INTO candidate_history(key,identity,body) VALUES(?,?,?)')
        .run(key, candidate.candidate, JSON.stringify(candidate));
      this.#db.prepare('UPDATE candidate SET key=? WHERE singleton=1').run(key);
      this.#invalidate();
      return this.#status();
    });
  }
  accept(record) {
    return this.#atomic(() => {
      const current = this.#row();
      const key = record?.receipt?.candidateKey;
      need(hash(key), 'invalid evidence candidate');
      const priorCandidate = this.#db.prepare('SELECT body FROM candidate_history WHERE key=?').get(key);
      need(priorCandidate, 'unknown evidence candidate');
      const candidate = JSON.parse(priorCandidate.body);
      const r = receiptValid(record, this.#trust, candidate, this.#clock());
      const negative = negativeReceipt(r);
      need(negative || key === current.key, 'superseded positive receipt');
      if (!negative) {
        need(evidenceMatches(r, candidate), 'receipt does not prove required evidence');
        if (r.kind === 'protection')
          need(r.payload.ownerId === this.#owner, 'protection gate is not tied to trusted owner');
        const prior = this.#db
          .prepare('SELECT body FROM receipt WHERE candidateKey=? AND kind=? ORDER BY rowid DESC LIMIT 1')
          .get(key, r.kind);
        need(
          !prior || JSON.parse(prior.body).receipt.issuedAt <= r.issuedAt,
          'older observation may not replace newer evidence',
        );
      }
      need(!this.#db.prepare('SELECT nonce FROM receipt WHERE nonce=?').get(r.nonce), 'replayed receipt');
      this.#db.prepare('INSERT INTO receipt VALUES(?,?,?,?)').run(r.nonce, key, r.kind, JSON.stringify(record));
      if (negative)
        this.#db
          .prepare('INSERT INTO incident VALUES(?,?,?,?)')
          .run('signed:' + r.nonce, key, r.payload.reasonCode, r.issuer);
      this.#invalidate();
      return this.#status();
    });
  }
  #readCurrentReceipt(record, candidate, now) {
    try {
      const r = receiptValid(record, this.#trust, candidate, now);
      if (negativeReceipt(r) || !evidenceMatches(r, candidate)) return null;
      if (r.kind === 'protection' && r.payload.ownerId !== this.#owner) return null;
      return r;
    } catch {
      // Latest evidence of a kind is invalid, expired or no longer trusted.
      // Never silently fall back to an older passing observation.
      return null;
    }
  }
  #currentReceipts(row, now) {
    const receipts = {};
    for (const entry of this.#db
      .prepare('SELECT body FROM receipt WHERE candidateKey=? ORDER BY rowid DESC')
      .all(row.key)) {
      const record = JSON.parse(entry.body);
      if (Object.hasOwn(receipts, record.receipt.kind)) continue;
      receipts[record.receipt.kind] = this.#readCurrentReceipt(record, row.candidate, now);
    }
    return receipts;
  }
  #missingEvidence(row, receipts) {
    const missing = requiredKinds.filter((k) => !receipts[k]);
    if (missing.length) return missing;
    if (!crossCheck(receipts, row.candidate)) missing.push('review-scope-mismatch');
    if (
      receipts.transport.payload.publisherWorkflowDigest !== receipts.protection.payload.publisherWorkflowDigest ||
      receipts.transport.payload.sourceExpiresAt !== receipts.ci.payload.expiresAt ||
      receipts.transport.payload.tarSha256 !== receipts.ci.payload.tarSha256
    )
      missing.push('transport-protection-mismatch');
    if (this.#db.prepare('SELECT run FROM dispatch_attempt WHERE run=?').get(receipts.transport.payload.publisherRun))
      missing.push('publisher-run-consumed');
    return missing;
  }
  #status() {
    const row = this.#row(),
      now = this.#clock();
    const receipts = this.#currentReceipts(row, now);
    const missing = this.#missingEvidence(row, receipts);
    const blockers = this.#unresolved(),
      incidentSnapshot = this.#incidentSnapshot();
    const ready = blockers.length === 0 && missing.length === 0;
    const snapshot = ready
      ? digest('owner-review-snapshot', {
          candidate: row.candidate,
          version: row.version,
          incidentSnapshot,
          receipts: requiredKinds.map((k) => receiptDigest(receipts[k])),
        })
      : null;
    const stored = this.#db.prepare('SELECT body FROM confirmation WHERE singleton=1').get();
    const confirm = stored ? JSON.parse(stored.body) : null;
    return {
      candidate: row.candidate,
      version: row.version,
      blocked: blockers.length > 0,
      blockers,
      incidentSnapshot,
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
  reportConcern(key, reason, actor, sourceCandidateKey) {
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
      const current = this.#row();
      const source = sourceCandidateKey ?? current.key;
      need(
        hash(source) && this.#db.prepare('SELECT key FROM candidate_history WHERE key=?').get(source),
        'unknown concern candidate',
      );
      this.#db.prepare('INSERT INTO incident VALUES(?,?,?,?)').run('owner:' + key, source, reason, actor.id);
      this.#invalidate();
      return this.#status();
    });
  }
  proposeRemediation({ incident, proposal, evidence, candidateKey: key }, actor) {
    need(
      actor?.role === 'engineer' &&
        this.#engineers.has(actor.id) &&
        incidentId(incident) &&
        id(proposal) &&
        hash(evidence),
      'trusted engineer remediation evidence required',
    );
    return this.#atomic(() => {
      const current = this.#row();
      const source = this.#db.prepare('SELECT candidateKey FROM incident WHERE id=?').get(incident);
      need(
        key === current.key &&
          current.candidate.lane === 'full' &&
          source &&
          source.candidateKey !== key &&
          this.#unresolved().includes(incident),
        'incident must be independently addressed in a full successor',
      );
      this.#db.prepare('INSERT INTO remediation VALUES(?,?,?,?,?)').run(proposal, incident, key, actor.id, evidence);
      this.#invalidate();
      return this.#status();
    });
  }
  verifyRemediation({ incident, proposal, evidence, candidateKey: key }, actor) {
    need(
      actor?.role === 'reviewer' &&
        this.#reviewers.has(actor.id) &&
        incidentId(incident) &&
        id(proposal) &&
        hash(evidence),
      'independent reviewer evidence required',
    );
    return this.#atomic(() => {
      const current = this.#row();
      const row = this.#db
        .prepare('SELECT * FROM remediation WHERE incident=? AND candidateKey=? ORDER BY rowid DESC LIMIT 1')
        .get(incident, key);
      need(
        key === current.key &&
          current.candidate.lane === 'full' &&
          row?.candidateKey === key &&
          row.id === proposal &&
          row.incident === incident &&
          row.engineer !== actor.id &&
          row.evidence !== evidence &&
          this.#unresolved().includes(incident),
        'current independent remediation proposal required',
      );
      this.#db.prepare('INSERT INTO resolution VALUES(?,?,?,?)').run(incident, proposal, actor.id, evidence);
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
  // Private operator-only snapshot for an independent rehearsal coordinator.
  // No caller-supplied run, artifact or review identity selects its inputs.
  rehearsalContext(snapshot) {
    return this.#atomic(() => {
      const current = this.#status();
      need(current.confirmCurrent && snapshot === current.snapshot, 'current owner confirmation required');
      const receipts = this.#currentReceipts(this.#row(), this.#clock());
      return {
        candidate: current.candidate,
        snapshot: current.snapshot,
        review: receipts.review.payload,
        transport: receipts.transport.payload,
        publicationEligible: false,
      };
    });
  }
  // Explicit local rehearsal, not a deploy grant. Consume the same exact
  // owner confirmation atomically after rechecking current proof and incident
  // state. No action outside this private registry is possible here.
  rehearseDispatch({ snapshot, run, attempt, artifactId, archiveSha256, reviewSnapshot, transport, freshEvidence }) {
    return this.#atomic(() => {
      const current = this.#status();
      const c = current.candidate;
      const latest = this.#db
        .prepare("SELECT body FROM receipt WHERE candidateKey=? AND kind='review' ORDER BY rowid DESC LIMIT 1")
        .get(candidateKey(c));
      const copied = this.#db
        .prepare("SELECT body FROM receipt WHERE candidateKey=? AND kind='transport' ORDER BY rowid DESC LIMIT 1")
        .get(candidateKey(c));
      const bound = copied && JSON.parse(copied.body).receipt.payload;
      need(
        current.confirmCurrent &&
          snapshot === current.snapshot &&
          run === c.run &&
          attempt === c.attempt &&
          artifactId === c.artifactId &&
          archiveSha256 === c.archiveSha256 &&
          latest &&
          JSON.parse(latest.body).receipt.payload.snapshot === reviewSnapshot &&
          bound &&
          transport &&
          [
            'publisherRun',
            'publisherAttempt',
            'publisherJobId',
            'publisherWorkflowDigest',
            'transportArtifactId',
            'transportArchiveSha256',
            'tarSha256',
          ].every((k) => transport[k] === bound[k]),
        'owner clearance, artifact or review snapshot changed',
      );
      if (freshEvidence !== undefined) {
        const signed = this.#currentReceipts(this.#row(), this.#clock());
        for (const kind of ['ci', 'protection', 'transport', 'review'])
          need(
            signed[kind] &&
              freshEvidence[kind] &&
              digest('fresh-dispatch-evidence', freshEvidence[kind]) ===
                digest('fresh-dispatch-evidence', signed[kind].payload),
            'fresh independently observed evidence differs from owner snapshot: ' + kind,
          );
      }
      this.#db
        .prepare('INSERT INTO dispatch_attempt VALUES(?,?,?,?)')
        .run(bound.publisherRun, bound.publisherJobId, candidateKey(c), snapshot);
      this.#db.exec('DELETE FROM confirmation; UPDATE candidate SET version=version+1 WHERE singleton=1;');
      return {
        simulation: true,
        wouldDispatch: c.candidate,
        archiveSha256: c.archiveSha256,
        transportArtifactId: bound.transportArtifactId,
        transportArchiveSha256: bound.transportArchiveSha256,
        publicationEligible: false,
      };
    });
  }
  // The actual production publisher must independently validate current GitHub,
  // reviewer and incident state while holding the final lock. This prototype
  // intentionally has no dispatch method, no Pages credential, and no authority.
}
