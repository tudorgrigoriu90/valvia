// Provisional private review data only. This store has no release authorization
// or clinical approval import. The live server does not enable it yet.
import { DatabaseSync } from 'node:sqlite';
import { lstatSync, openSync, closeSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute } from 'node:path';
import { targetDigest } from '../code/manifest.mjs';
import { validateTargetCensus } from '../code/compare-target-censuses.mjs';

const negative = new Set(['changes', 'investigate', 'rejected']);
const actions = new Set(['comment', 'reviewed', ...negative]);
const hash = (s) => typeof s === 'string' && /^[a-f0-9]{64}$/.test(s);
const own = (actor) => actor?.role === 'owner' && typeof actor.id === 'string' && actor.id.length > 0;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
function openPrivate(filename) {
  if (filename === ':memory:') return new DatabaseSync(filename);
  need(isAbsolute(filename), 'absolute private database path required');
  const directory = dirname(filename);
  need(realpathSync(directory) === directory, 'linked database directory');
  const dir = lstatSync(directory);
  need(
    dir.isDirectory() && (dir.mode & 0o077) === 0 && (process.getuid === undefined || dir.uid === process.getuid()),
    'private database directory required',
  );
  try {
    closeSync(openSync(filename, 'wx', 0o600));
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
  }
  const file = lstatSync(filename);
  need(
    file.isFile() &&
      file.nlink === 1 &&
      (file.mode & 0o077) === 0 &&
      (process.getuid === undefined || file.uid === process.getuid()),
    'unsafe review database',
  );
  return new DatabaseSync(filename);
}
function payloadValid(p) {
  return (
    p &&
    typeof p === 'object' &&
    Object.keys(p).length === 8 &&
    typeof p.candidate === 'string' &&
    hash(p.graph) &&
    hash(p.digest) &&
    typeof p.target === 'string' &&
    Number.isSafeInteger(p.version) &&
    p.version >= 0 &&
    typeof p.key === 'string' &&
    /^[a-zA-Z0-9_-]{20,100}$/.test(p.key) &&
    actions.has(p.action) &&
    typeof p.note === 'string' &&
    p.note.length <= 1000 &&
    (!negative.has(p.action) || p.note.trim().length > 0) &&
    !Array.from(p.note).some((c) => c.codePointAt(0) < 32 && !['\n', '\t'].includes(c))
  );
}

export class ReviewStore {
  #db;
  #context;
  #targets;
  #routes;
  constructor({ filename, census, expected }) {
    validateTargetCensus(census);
    need(
      census.candidate === expected.candidate &&
        census.stage === expected.stage &&
        census.graphDigest === expected.graph &&
        census.revision === expected.revision,
      'candidate binding differs',
    );
    this.#context = {
      candidate: census.candidate,
      graph: census.graphDigest,
      stage: census.stage,
      publicationEligible: false,
    };
    this.#targets = new Map();
    this.#routes = new Map();
    for (const t of census.targets.filter((t) => t.required)) {
      need(
        typeof t.route === 'string' &&
          t.route.startsWith('/') &&
          !t.route.startsWith('//') &&
          !t.route.startsWith('/internal-source/') &&
          !/[?#\\]/.test(t.route) &&
          typeof t.anchor === 'string' &&
          typeof t.kind === 'string',
        'unsafe target context',
      );
      const target = { id: t.id, route: t.route, anchor: t.anchor, kind: t.kind, digest: t.digest };
      this.#targets.set(t.id, target);
      if (!this.#routes.has(t.route)) this.#routes.set(t.route, []);
      this.#routes.get(t.route).push(target);
    }
    need(this.#targets.size > 0, 'empty reviewable scope');
    this.#db = openPrivate(filename);
    try {
      this.#db.exec(`
        PRAGMA synchronous=FULL;
        PRAGMA trusted_schema=OFF;
        PRAGMA max_page_count=16384;
        CREATE TABLE IF NOT EXISTS binding(singleton INTEGER PRIMARY KEY CHECK(singleton=1), context TEXT NOT NULL) STRICT;
        CREATE TABLE IF NOT EXISTS review_event(
          actor TEXT NOT NULL, request_key TEXT NOT NULL, payload TEXT NOT NULL,
          target TEXT NOT NULL, version INTEGER NOT NULL, detail TEXT NOT NULL, result TEXT NOT NULL,
          PRIMARY KEY(actor, request_key)
        ) STRICT;
        CREATE INDEX IF NOT EXISTS review_target_history ON review_event(target, version);
        CREATE TABLE IF NOT EXISTS target_state(
          target TEXT PRIMARY KEY, version INTEGER NOT NULL, status TEXT NOT NULL, blocked INTEGER NOT NULL
        ) STRICT;
      `);
      const binding = JSON.stringify(this.#context);
      this.#db.prepare('INSERT OR IGNORE INTO binding VALUES (1,?)').run(binding);
      need(
        this.#db.prepare('SELECT context FROM binding WHERE singleton=1').get().context === binding,
        'review database belongs to another candidate',
      );
    } catch (error) {
      this.#db.close();
      throw error;
    }
  }
  close() {
    this.#db.close();
  }
  #state(id) {
    return (
      this.#db.prepare('SELECT version,status,blocked FROM target_state WHERE target=?').get(id) ?? {
        version: 0,
        status: 'pending',
        blocked: 0,
      }
    );
  }
  page(route, actor) {
    need(own(actor), 'owner review access required');
    const targets = this.#routes.get(route);
    if (!targets) return undefined;
    return { ...this.#context, targets: targets.map((t) => ({ ...t, ...this.#state(t.id) })) };
  }
  history(target, actor) {
    need(own(actor), 'owner review access required');
    if (!this.#targets.has(target)) return undefined;
    const entries = this.#db
      .prepare('SELECT detail,result FROM review_event WHERE target=? ORDER BY version DESC LIMIT 100')
      .all(target);
    return entries.map((entry) => {
      const detail = JSON.parse(entry.detail);
      return {
        note: detail.note,
        action: detail.action,
        candidate: detail.candidate,
        digest: detail.digest,
        ...JSON.parse(entry.result),
      };
    });
  }
  #atomic(fn) {
    this.#db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.#db.exec('COMMIT');
      return result;
    } catch (error) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK');
      throw error;
    }
  }
  #record(p, actor, payload, version, result) {
    this.#db
      .prepare('INSERT INTO review_event VALUES (?,?,?,?,?,?,?)')
      .run(actor.id, p.key, payload, p.target, version, JSON.stringify(p), JSON.stringify(result));
    return result;
  }
  submit(p, actor) {
    need(own(actor), 'owner review access required');
    need(payloadValid(p), 'invalid review payload');
    const target = this.#targets.get(p.target);
    need(target, 'unknown review target');
    const payload = targetDigest('provisional-review-event', p);
    return this.#atomic(() => {
      const prior = this.#db
        .prepare('SELECT payload,result FROM review_event WHERE actor=? AND request_key=?')
        .get(actor.id, p.key);
      if (prior)
        return prior.payload === payload ? JSON.parse(prior.result) : { status: 409, disposition: 'key-conflict' };
      const state = this.#state(p.target);
      const stale =
        p.candidate !== this.#context.candidate ||
        p.graph !== this.#context.graph ||
        p.digest !== target.digest ||
        p.version !== state.version;
      if (stale && !negative.has(p.action)) return { status: 409, disposition: 'stale' };
      const version = state.version + 1;
      const blocked = state.blocked || negative.has(p.action) ? 1 : 0;
      let status = state.status;
      if (stale) status = 'quarantined';
      else if (negative.has(p.action)) status = p.action;
      else if (!state.blocked && p.action !== 'comment') status = p.action;
      // A late negative is retained privately, and a later positive cannot
      // clear a blocker. Disposition needs the future independent workflow.
      this.#db
        .prepare(
          'INSERT INTO target_state VALUES (?,?,?,?) ON CONFLICT(target) DO UPDATE SET version=excluded.version,status=excluded.status,blocked=excluded.blocked',
        )
        .run(p.target, version, status, blocked);
      return this.#record(p, actor, payload, version, {
        status: stale ? 409 : 200,
        disposition: status,
        version,
        blocked: Boolean(blocked),
        publicationEligible: false,
      });
    });
  }
}
