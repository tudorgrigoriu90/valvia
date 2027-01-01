// Private staging only. This database cannot modify the candidate or its review ledger.
import { DatabaseSync } from 'node:sqlite';
import { constants, openSync, closeSync, readSync, fstatSync, lstatSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';

const APP_ID = 0x56503131; // VP11
const MAX_CATALOG = 128,
  MAX_REVISIONS = 4096,
  MAX_EVENTS = 4096;
const MAX_FILE = 64 * 1024 * 1024;
const concerns = new Set(['changes', 'rejected', 'investigate']);
const keys = ['id', 'revision', 'digest', 'version', 'key', 'action', 'note', 'context'];
const response = (status, disposition) => ({ status, disposition });
const requireValue = (ok, reason) => {
  if (!ok) throw new Error(reason);
};
const text = (value, limit) =>
  typeof value === 'string' &&
  value.length <= limit &&
  value.isWellFormed() &&
  !Array.from(value).some((c) => {
    const n = c.codePointAt(0);
    return (n < 32 && ![9, 10, 13].includes(n)) || n === 127;
  });
const descriptor = (p) =>
  p &&
  text(p.id, 96) &&
  /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p.id) &&
  Number.isSafeInteger(p.revision) &&
  p.revision > 0 &&
  text(p.digest, 64) &&
  /^[a-f0-9]{64}$/.test(p.digest);
function valid(p) {
  return (
    typeof p === 'object' &&
    p !== null &&
    !Array.isArray(p) &&
    Object.keys(p).length === keys.length &&
    keys.every((k) => Object.hasOwn(p, k)) &&
    descriptor(p) &&
    Number.isSafeInteger(p.version) &&
    p.version >= 0 &&
    text(p.key, 100) &&
    /^[A-Za-z0-9_-]{20,100}$/.test(p.key) &&
    text(p.context, 200) &&
    text(p.note, 1000) &&
    (p.action === 'approved' || ((p.action === 'comment' || concerns.has(p.action)) && !!p.note.trim()))
  );
}

// Linux deployment. Only root and the service account may control the path.
function checkFile(filename) {
  const uid = process.geteuid();
  requireValue(
    text(filename, 4096) && isAbsolute(filename) && resolve(filename) === filename,
    'An absolute normalized prototype database path is required',
  );
  for (let dir = dirname(filename); ; dir = dirname(dir)) {
    const stat = lstatSync(dir);
    requireValue(
      stat.isDirectory() && (stat.uid === 0 || stat.uid === uid) && (!(stat.mode & 0o022) || stat.mode & 0o1000),
      'Untrusted directory in prototype database path',
    );
    if (dir === dirname(filename)) {
      requireValue(stat.uid === uid && (stat.mode & 0o777) === 0o700, 'Use an owned 0700 private directory');
    }
    if (dir === dirname(dir)) break;
  }
  for (const suffix of ['-wal', '-shm', '-journal']) {
    requireValue(
      !lstatSync(filename + suffix, { throwIfNoEntry: false }),
      'Unexpected SQLite sidecar. Stop and inspect the private store before reopening',
    );
  }
  const stat = lstatSync(filename, { throwIfNoEntry: false });
  if (stat)
    requireValue(
      stat.isFile() && stat.uid === uid && stat.nlink === 1 && (stat.mode & 0o777) === 0o600 && stat.size <= MAX_FILE,
      'Use an owned 0600 regular database file',
    );
  const fd = openSync(
    filename,
    constants.O_NOFOLLOW | (stat ? constants.O_RDONLY : constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL),
    0o600,
  );
  try {
    const opened = fstatSync(fd);
    requireValue(
      opened.isFile() &&
        opened.uid === uid &&
        opened.nlink === 1 &&
        (opened.mode & 0o777) === 0o600 &&
        (!stat || (stat.ino === opened.ino && stat.dev === opened.dev)),
      'Prototype database changed during path validation',
    );
    if (opened.size) {
      const header = Buffer.alloc(72);
      requireValue(
        readSync(fd, header, 0, 72, 0) === 72 && header.readUInt32BE(68) === APP_ID && header.readUInt32BE(60) === 1,
        'Expected a separate VP11 prototype store',
      );
    }
  } finally {
    closeSync(fd);
  }
}

export class PrototypeStore {
  #db;
  #items;
  #catalog;
  constructor({ filename, items, priorItems = [] }) {
    requireValue(
      Array.isArray(items) &&
        items.length <= MAX_CATALOG &&
        items.every(descriptor) &&
        new Set(items.map((t) => t.id)).size === items.length,
      'Invalid or duplicate prototype descriptor',
    );
    requireValue(
      items.every((t) => t.archived === undefined || typeof t.archived === 'boolean') &&
        Array.isArray(priorItems) &&
        priorItems.length <= MAX_REVISIONS &&
        priorItems.every((t) => descriptor(t) && items.some((now) => t.id === now.id && t.revision < now.revision)) &&
        new Set(priorItems.map((t) => t.id + '/' + t.revision)).size === priorItems.length,
      'Invalid prior prototype descriptor or archive marker',
    );
    this.#items = items.map(({ id, revision, digest, archived }) => ({
      id,
      revision,
      digest,
      ...(archived ? { archived: true } : {}),
    }));
    this.#catalog = JSON.stringify(this.#items.slice().sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)));
    if (filename !== ':memory:') checkFile(filename);
    this.#db = new DatabaseSync(filename, { timeout: 2000, allowExtension: false });
    try {
      this.#db.exec('PRAGMA trusted_schema=OFF; PRAGMA synchronous=FULL; PRAGMA foreign_keys=ON;');
      const page = this.#db.prepare('PRAGMA page_size').get().page_size;
      this.#db.exec('PRAGMA max_page_count=' + Math.floor(MAX_FILE / page));
      this.#transaction(true, () => this.#register(priorItems));
    } catch (e) {
      this.close();
      throw e;
    }
  }

  #transaction(write, body) {
    this.#db.exec(write ? 'BEGIN IMMEDIATE' : 'BEGIN');
    try {
      const result = body();
      this.#db.exec('COMMIT');
      return result;
    } catch (e) {
      if (this.#db.isTransaction) this.#db.exec('ROLLBACK');
      throw e;
    }
  }

  #register(priorItems) {
    const db = this.#db;
    if (!db.prepare('SELECT 1 FROM sqlite_schema LIMIT 1').get()) {
      db.exec(`
        PRAGMA application_id=${APP_ID};
        PRAGMA user_version=1;
        CREATE TABLE catalog(singleton INTEGER PRIMARY KEY CHECK(singleton=1), body TEXT NOT NULL) STRICT;
        CREATE TABLE prototypes(
          id TEXT NOT NULL, revision INTEGER NOT NULL, digest TEXT NOT NULL,
          archived INTEGER NOT NULL DEFAULT 0 CHECK(archived IN (0,1)), PRIMARY KEY(id,revision)
        ) STRICT;
        CREATE TABLE events(
          seq INTEGER PRIMARY KEY, actor TEXT NOT NULL, request_key TEXT NOT NULL UNIQUE,
          id TEXT NOT NULL, revision INTEGER NOT NULL, version INTEGER NOT NULL, action TEXT NOT NULL,
          note TEXT NOT NULL, context TEXT NOT NULL, at TEXT NOT NULL,
          UNIQUE(id,revision,version), FOREIGN KEY(id,revision) REFERENCES prototypes(id,revision)
        ) STRICT;
        CREATE INDEX prototype_history ON events(id,seq);
      `);
    }
    requireValue(
      db.prepare('PRAGMA application_id').get().application_id === APP_ID &&
        db.prepare('PRAGMA user_version').get().user_version === 1,
      'Unexpected prototype store schema',
    );
    const last = db.prepare('SELECT max(revision) AS latest FROM prototypes WHERE id=?');
    const lookup = db.prepare('SELECT digest,archived FROM prototypes WHERE id=? AND revision=?');
    const add = db.prepare('INSERT INTO prototypes(id,revision,digest,archived) VALUES(?,?,?,?)');
    const retire = db.prepare('UPDATE prototypes SET archived=1 WHERE id=? AND revision=?');
    const register = (t, archived) => {
      const old = lookup.get(t.id, t.revision);
      if (!old) add.run(t.id, t.revision, t.digest, archived ? 1 : 0);
      else {
        requireValue(
          old.digest === t.digest && (!old.archived || archived),
          'Prototype digest changed or archived revision reopened. Assign a new revision',
        );
        if (archived && !old.archived) retire.run(t.id, t.revision);
      }
    };
    for (const item of this.#items) {
      requireValue((last.get(item.id).latest ?? 0) <= item.revision, 'Prototype revision rollback');
      register(item, !!item.archived);
    }
    const currentIds = new Set(this.#items.map((item) => item.id));
    requireValue(
      db
        .prepare('SELECT DISTINCT id FROM prototypes')
        .all()
        .every((row) => currentIds.has(row.id)),
      'Catalog omitted a known prototype. Archive it explicitly',
    );
    for (const item of priorItems) register(item, true);
    requireValue(
      db.prepare('SELECT count(*) AS n FROM prototypes').get().n <= MAX_REVISIONS,
      'Prototype revision capacity reached',
    );
    db.prepare('INSERT INTO catalog VALUES(1,?) ON CONFLICT(singleton) DO UPDATE SET body=excluded.body').run(
      this.#catalog,
    );
  }

  #current() {
    return this.#db.prepare('SELECT body FROM catalog WHERE singleton=1').get()?.body === this.#catalog;
  }

  #state(t) {
    const history = this.#db
      .prepare('SELECT revision,action,note,at,context FROM events WHERE id=? ORDER BY seq DESC')
      .all(t.id)
      .map((e) => ({ ...e }));
    const current = history.filter((e) => e.revision === t.revision);
    const hold = history.find((e) => concerns.has(e.action));
    const status = hold?.action ?? (current.some((e) => e.action === 'approved') ? 'approved' : 'pending');
    return { ...t, status, version: current.length, blocked: !!hold, history };
  }

  // Read only from an already authenticated, owner-only handler.
  read() {
    return this.#transaction(false, () => {
      requireValue(this.#current(), 'Prototype catalog changed. Reload the service');
      return this.#items.map((t) => this.#state(t));
    });
  }

  submit(p, actor) {
    if (actor?.role !== 'owner' || !text(actor.id, 256) || !actor.id.trim()) return response(403, 'forbidden');
    if (!valid(p)) return response(400, 'invalid');
    return this.#transaction(true, () => {
      const t = this.#items.find((item) => item.id === p.id);
      if (!t || t.archived || t.revision !== p.revision || t.digest !== p.digest || !this.#current())
        return response(409, 'stale');
      const old = this.#db.prepare('SELECT * FROM events WHERE request_key=?').get(p.key);
      if (old) {
        const same =
          old.actor === actor.id &&
          ['id', 'revision', 'version', 'action', 'note', 'context'].every((k) => old[k] === p[k]);
        return same ? response(200, 'replayed') : response(409, 'key-conflict');
      }
      const state = this.#state(t);
      if (p.version !== state.version) return response(409, 'stale');
      if (p.action === 'approved' && state.status !== 'pending') return response(409, 'unavailable');
      if (this.#db.prepare('SELECT count(*) AS n FROM events').get().n >= MAX_EVENTS) return response(409, 'capacity');
      this.#db
        .prepare(
          `INSERT INTO events(actor,request_key,id,revision,version,action,note,context,at)
        VALUES(?,?,?,?,?,?,?,?,?)`,
        )
        .run(actor.id, p.key, t.id, t.revision, p.version, p.action, p.note, p.context, new Date().toISOString());
      return response(200, 'recorded');
    });
  }

  close() {
    if (this.#db?.isOpen) this.#db.close();
  }
}
