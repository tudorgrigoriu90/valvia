/**
 * Isolated review ledger for one release train. Node 24, built-ins only.
 * Call from a trusted process. This API has no network or authentication layer.
 */
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { compareCanonical } from './local-paths.mjs';

const assert = (ok, message) => {
  if (!ok) throw new Error(message);
};
const object = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const idOK = (x) => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_:.@/#-]{0,255}$/.test(x);
function actorOK(actor) {
  assert(object(actor) && idOK(actor.id) && ['engineer', 'reviewer'].includes(actor.role), 'Invalid actor');
}
function validateNote(note, mandatory) {
  assert(
    typeof note === 'string' && note.length <= 4000 && !note.includes('\0') && (!mandatory || note.trim()),
    'A valid note is required (1–4000 characters)',
  );
}
function now() {
  return new Date().toISOString();
}

// Use stable identities and a canonical, order-independent dependency list.
// A scope change is explicit. Never infer identity from text or DOM position.
function prepare(raw) {
  assert(Array.isArray(raw) && raw.length, 'Empty target set');
  const targets = new Map(),
    waiting = new Map(),
    downstream = new Map();
  for (const t of raw) {
    assert(object(t) && idOK(t.id) && !targets.has(t.id), 'Missing or duplicate target ID');
    const { id, digest, required = true, dependsOn = [], scope = 'default' } = t;
    assert(typeof digest === 'string' && /^[a-f0-9]{64}$/.test(digest), 'Invalid target digest');
    assert(typeof required === 'boolean' && idOK(scope), 'Invalid required flag or scope');
    assert(
      Array.isArray(dependsOn) && dependsOn.every(idOK) && new Set(dependsOn).size === dependsOn.length,
      'Invalid dependency list',
    );
    targets.set(id, { id, digest, required, scope, dependsOn: [...dependsOn].sort(compareCanonical) });
    waiting.set(id, dependsOn.length);
    downstream.set(id, []);
  }
  orderDependencies(targets, waiting, downstream);
  return targets;
}

function orderDependencies(targets, waiting, downstream) {
  const queue = [];
  for (const t of targets.values()) {
    if (!t.dependsOn.length) queue.push(t);
    for (const d of t.dependsOn) {
      assert(targets.has(d), 'Unknown dependency: ' + d);
      downstream.get(d).push(t);
    }
  }
  assert(
    [...targets.values()].some((t) => t.required),
    'No required targets',
  );
  // Iterative to handle long chains without recursion or enumerating all paths.
  for (const t of queue) {
    const edges = t.dependsOn.map((d) => [d, targets.get(d).effective]);
    t.effective = createHash('sha256')
      .update(JSON.stringify(['valvia-review-v1', t.id, t.digest, t.scope, t.required, edges]))
      .digest('hex');
    for (const next of downstream.get(t.id)) {
      const remaining = waiting.get(next.id) - 1;
      waiting.set(next.id, remaining);
      if (!remaining) queue.push(next);
    }
  }
  assert(queue.length === targets.size, 'Cyclic dependencies');
}

const ddl = `
PRAGMA foreign_keys=ON;
PRAGMA busy_timeout=2500;
CREATE TABLE IF NOT EXISTS candidate(
  seq INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE,
  previous TEXT REFERENCES candidate(id),
  registeredBy TEXT NOT NULL,
  registeredAt TEXT NOT NULL,
  targetCount INTEGER NOT NULL CHECK(targetCount>0)
) STRICT;
CREATE TABLE IF NOT EXISTS target(
  candidate TEXT NOT NULL REFERENCES candidate(id),
  id TEXT NOT NULL,
  digest TEXT NOT NULL,
  effective TEXT NOT NULL,
  scope TEXT NOT NULL,
  required INTEGER NOT NULL CHECK(required IN (0,1)),
  dependsOn TEXT NOT NULL,
  PRIMARY KEY(candidate,id)
) STRICT;
CREATE TABLE IF NOT EXISTS review_event(
  candidate TEXT NOT NULL,
  id TEXT NOT NULL,
  version INTEGER NOT NULL CHECK(version>=0),
  action TEXT NOT NULL CHECK(action IN ('created','invalidated','carried','comment','approved','investigate','ready','changes','rejected')),
  actor TEXT NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('engineer','reviewer')),
  occurredAt TEXT NOT NULL,
  note TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('pending','changes','rejected','investigate','ready','approved')),
  issue TEXT CHECK(issue IN ('changes','rejected','investigate')),
  approvedBy TEXT,
  approvedOn TEXT REFERENCES candidate(id),
  PRIMARY KEY(candidate,id,version),
  FOREIGN KEY(candidate,id) REFERENCES target(candidate,id),
  CHECK((status='approved' AND approvedBy IS NOT NULL AND approvedOn IS NOT NULL AND issue IS NULL) OR
        (status<>'approved' AND approvedBy IS NULL AND approvedOn IS NULL))
) STRICT;
`;

function transition(current, action, actor, note) {
  const hasIssue = current.issue !== null;
  const reviewer = actor.role === 'reviewer';
  if (action === 'comment') {
    validateNote(note, true);
    return current;
  }
  const approved = action === 'approved';
  validateNote(note, !approved || hasIssue);
  if (approved) {
    assert(reviewer, 'Reviewer approval required');
    assert(!hasIssue || current.status === 'ready', 'Engineer re-review handoff required');
    assert(current.status !== 'approved', 'Already approved');
  } else if (action === 'ready') {
    assert(!reviewer && hasIssue && current.status !== 'ready', 'Engineer and active issue required');
  } else if (action !== 'investigate') {
    assert(reviewer && ['changes', 'rejected'].includes(action), 'Invalid action or role');
  }
  let issue = action === 'ready' ? current.issue : action;
  if (approved) issue = null;
  return {
    status: action,
    issue,
    approvedBy: approved ? actor.id : null,
    approvedOn: approved ? current.candidate : null,
  };
}

function compareScope(required, expectedRequired, blockers) {
  if (expectedRequired !== undefined) {
    assert(
      Array.isArray(expectedRequired) &&
        expectedRequired.length &&
        expectedRequired.every(idOK) &&
        new Set(expectedRequired).size === expectedRequired.length,
      'Invalid external scope',
    );
    const wanted = new Set(expectedRequired);
    for (const key of wanted) if (!required.has(key)) blockers.push('missing:' + key);
    for (const key of required) if (!wanted.has(key)) blockers.push('unexpected:' + key);
  }
}

export class Ledger {
  #db;
  constructor(filename = ':memory:') {
    this.#db = filename instanceof DatabaseSync ? filename : new DatabaseSync(filename);
    this.#db.exec(ddl);
    for (const table of ['candidate', 'target', 'review_event']) {
      for (const op of ['UPDATE', 'DELETE']) {
        this.#db.exec(`CREATE TRIGGER IF NOT EXISTS deny_${op}_${table}
          BEFORE ${op} ON ${table} BEGIN SELECT RAISE(ABORT,'Append-only ledger'); END;`);
      }
    }
  }
  close() {
    this.#db.close();
  }
  #transaction(work, write = true) {
    // The release coordinator owns commit and rollback when embedded.
    if (this.#db.isTransaction) return work();
    this.#db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = work();
      this.#db.exec('COMMIT');
      return result;
    } catch (e) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK');
      throw e;
    }
  }
  #head() {
    return this.#db.prepare('SELECT id FROM candidate ORDER BY seq DESC LIMIT 1').get()?.id ?? null;
  }
  #snapshot(candidate) {
    assert(idOK(candidate), 'Invalid candidate ID');
    const info = this.#db.prepare('SELECT * FROM candidate WHERE id=?').get(candidate);
    assert(info, 'Unknown candidate');
    const rows = this.#db
      .prepare(
        `
      SELECT t.*,e.version,e.status,e.issue,e.approvedBy,e.approvedOn,e.occurredAt
      FROM target t JOIN review_event e USING (candidate,id)
      WHERE t.candidate=? AND e.version=(SELECT max(x.version) FROM review_event x
        WHERE x.candidate=t.candidate AND x.id=t.id)
      ORDER BY t.id`,
      )
      .all(candidate);
    assert(rows.length === info.targetCount, 'Incomplete candidate');
    return rows.map((t) => ({ ...t, required: t.required === 1, dependsOn: JSON.parse(t.dependsOn) }));
  }
  #append(candidate, id, version, action, actor, note, state) {
    this.#db
      .prepare('INSERT INTO review_event VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
      .run(
        candidate,
        id,
        version,
        action,
        actor.id,
        actor.role,
        now(),
        note,
        state.status,
        state.issue,
        state.approvedBy,
        state.approvedOn,
      );
  }
  register({ id, previous, targets }, actor) {
    actorOK(actor);
    assert(actor.role === 'engineer', 'Engineer registration required');
    assert(idOK(id) && (previous === null || idOK(previous)), 'Explicit candidate and predecessor required');
    const manifest = prepare(targets);
    return this.#transaction(() => {
      assert(this.#head() === previous, 'Stale predecessor');
      const prior = new Map((previous ? this.#snapshot(previous) : []).map((t) => [t.id, t]));
      for (const t of prior.values()) {
        assert(manifest.has(t.id), 'Missing prior target: ' + t.id);
        assert(!t.required || manifest.get(t.id).required, 'Required target downgraded: ' + t.id);
      }
      this.#db
        .prepare('INSERT INTO candidate(id,previous,registeredBy,registeredAt,targetCount) VALUES(?,?,?,?,?)')
        .run(id, previous, actor.id, now(), manifest.size);
      const put = this.#db.prepare('INSERT INTO target VALUES(?,?,?,?,?,?,?)');
      for (const t of manifest.values()) {
        const old = prior.get(t.id);
        const same = old?.effective === t.effective;
        const state = same
          ? old
          : {
              status: 'pending',
              issue: old?.issue ?? null,
              approvedBy: null,
              approvedOn: null,
            };
        put.run(id, t.id, t.digest, t.effective, t.scope, Number(t.required), JSON.stringify(t.dependsOn));
        let event = old ? 'invalidated' : 'created';
        if (same) event = 'carried';
        this.#append(id, t.id, 0, event, actor, '', state);
      }
      return id;
    });
  }
  #write(candidate, id, expectedVersion, action, actor, note) {
    actorOK(actor);
    assert(
      idOK(id) && idOK(candidate) && Number.isSafeInteger(expectedVersion) && expectedVersion >= 0,
      'Invalid review write',
    );
    return this.#transaction(() => {
      assert(this.#head() === candidate, 'Superseded candidate');
      const current = this.#db
        .prepare('SELECT * FROM review_event WHERE candidate=? AND id=? ORDER BY version DESC LIMIT 1')
        .get(candidate, id);
      assert(current, 'Unknown target');
      assert(current.version === expectedVersion, 'Stale version');
      const state = transition(current, action, actor, note);
      this.#append(candidate, id, expectedVersion + 1, action, actor, note, state);
      return expectedVersion + 1;
    });
  }
  decide(candidate, id, expectedVersion, action, actor, note = '') {
    assert(action !== 'comment', 'Use comment()');
    return this.#write(candidate, id, expectedVersion, action, actor, note);
  }
  comment(candidate, id, expectedVersion, note, actor) {
    return this.#write(candidate, id, expectedVersion, 'comment', actor, note);
  }
  history(candidate, id) {
    assert(idOK(id) && idOK(candidate), 'Invalid history scope');
    const events = this.#db
      .prepare('SELECT * FROM review_event WHERE candidate=? AND id=? ORDER BY version')
      .all(candidate, id);
    assert(events.length, 'Unknown target');
    return events;
  }
  summary(candidate, expectedRequired) {
    return this.#transaction(() => {
      const targets = this.#snapshot(candidate);
      const blockers = [];
      if (this.#head() !== candidate) blockers.push('superseded');
      const required = new Set(targets.filter((t) => t.required).map((t) => t.id));
      assert(required.size > 0, 'No required targets');
      compareScope(required, expectedRequired, blockers);
      for (const t of targets) {
        if (t.issue || (t.required && t.status !== 'approved')) blockers.push(t.id + ':' + t.status);
      }
      return { candidate, ready: blockers.length === 0, targets, blockers };
    }, false);
  }
}
