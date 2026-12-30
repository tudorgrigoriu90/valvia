// Trusted local API only. No web listener, identity provider, CI client or deploy credentials.
// One database per release, one active candidate. The integration owns release rotation.
import { DatabaseSync } from 'node:sqlite';
import { Ledger } from './ledger.mjs';
import { begin, transition, assess } from './release.mjs';

const requireThat = (ok, explanation) => {
  if (!ok) throw new Error(explanation);
};
const allowed = new Set(['test', 'finding', 'disposition', 'resolve', 'authorize', 'revoke']);
const blocking = new Set(['investigate', 'changes', 'rejected']);
const identity = (a) => ({ id: a.id, role: a.role });

export class Desk {
  #db;
  #ledger;
  constructor(filename = ':memory:') {
    this.#db = new DatabaseSync(filename);
    this.#ledger = new Ledger(this.#db);
    this.#db.exec(
      'PRAGMA synchronous=FULL; ' +
        'CREATE TABLE IF NOT EXISTS release_state(' +
        'singleton INTEGER PRIMARY KEY CHECK(singleton=1), version INTEGER NOT NULL, state TEXT NOT NULL) STRICT;',
    );
  }
  close() {
    this.#db.close();
  }
  #read() {
    const row = this.#db.prepare('SELECT version,state FROM release_state WHERE singleton=1').get();
    return row && { version: row.version, s: JSON.parse(row.state) };
  }
  #summary(s) {
    return this.#ledger.summary(s.current.id, s.current.required);
  }
  #describe({ s, version }) {
    const review = this.#summary(s);
    return {
      release: s.release,
      version,
      build: s.current,
      review,
      findings: s.findings,
      proofs: s.proofs,
      ...assess(s, review),
    };
  }
  #atomic(fn, write = true) {
    this.#db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = fn(this.#read());
      this.#db.exec('COMMIT');
      return result;
    } catch (error) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK');
      throw error;
    }
  }
  #save(s, version) {
    // All writes run inside one SQLite writer transaction. The state includes
    // policy history. Ledger entries retain detailed notes and per-item versions.
    const wire = JSON.stringify(s);
    this.#db
      .prepare(
        'INSERT INTO release_state VALUES (1,?,?) ON CONFLICT(singleton) ' +
          'DO UPDATE SET version=excluded.version, state=excluded.state',
      )
      .run(version, wire);
    const result = this.#describe({ s: JSON.parse(wire), version });
    const actual = new Set(result.review.targets.filter((t) => t.required).map((t) => t.id));
    requireThat(
      actual.size === s.current.required.length && s.current.required.every((id) => actual.has(id)),
      'review scope differs from expected scope',
    );
    return result;
  }
  current() {
    return this.#atomic((row) => {
      requireThat(row, 'unregistered release');
      return this.#describe(row);
    }, false);
  }
  history(candidate, target) {
    return this.#ledger.history(candidate, target);
  }
  events() {
    return this.#atomic((row) => {
      requireThat(row, 'unregistered release');
      return row.s.events;
    }, false);
  }
  // Trusted inputs must come from the release registry and build attestation.
  register({ release, build, targets, previous, version }, actor) {
    return this.#atomic((row) => {
      requireThat(version === (row?.version ?? 0) && previous === (row?.s.current.id ?? null), 'stale registration');
      requireThat(!row || release === row.s.release, 'wrong release');
      requireThat(
        typeof build?.id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(build.id),
        'invalid staging id',
      );
      const s = row
        ? transition(row.s, { type: 'replace', candidate: previous, epoch: row.s.epoch, build }, actor)
        : begin(release, build, actor);
      this.#ledger.register({ id: build.id, previous, targets }, actor);
      return this.#save(s, version + 1);
    });
  }
  // The caller supplies the displayed epoch. Never silently rebase a CI result
  // or release approval. A human finding is allowed after another reviewer writes.
  command(event, actor) {
    requireThat(allowed.has(event?.type), 'unsupported command');
    return this.#atomic((row) => {
      requireThat(row, 'unregistered release');
      const s = transition(row.s, event, identity(actor), this.#summary(row.s));
      return this.#save(s, row.version + 1);
    });
  }
  #independentHandoff(candidate, target, actor) {
    const actions = this.#ledger.history(candidate, target);
    // The handoff can have been carried over from an unchanged item.
    let previous = candidate;
    let last = actions.findLast((e) => e.action === 'ready');
    while (!last) {
      previous = this.#db.prepare('SELECT previous FROM candidate WHERE id=?').get(previous)?.previous;
      if (!previous) break;
      last = this.#ledger.history(previous, target).findLast((e) => e.action === 'ready');
    }
    requireThat(last && last.actor !== actor.id, 'independent re-review required');
  }
  review({ candidate, target, version, action, note = '', level }, actor) {
    return this.#atomic((row) => {
      requireThat(row && row.s.current.id === candidate, 'stale review candidate');
      let { s } = row;
      // Only a note with no risk label can remain informational.
      if (action === 'comment' && level !== undefined) action = 'investigate';
      if (action === 'comment') {
        this.#ledger.comment(candidate, target, version, note, actor);
      } else {
        const before = this.#summary(s).targets.find((t) => t.id === target);
        if (action === 'approved' && before?.issue) this.#independentHandoff(candidate, target, actor);
        this.#ledger.decide(candidate, target, version, action, actor, note);
        if (blocking.has(action)) {
          // Uncertainty, investigation and rejection escalate by default.
          const risk = action === 'changes' ? (level ?? 'unknown') : 'unknown';
          s = transition(s, { type: 'review-block', target, level: risk, note, candidate, epoch: s.epoch }, actor);
        }
      }
      // Even informational edits change the snapshot the owner saw.
      s.authorization = null;
      return this.#save(s, row.version + 1);
    });
  }
}
