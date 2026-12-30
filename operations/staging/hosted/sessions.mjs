// Host-only cookies and short-lived opaque, server-side sessions. No tokens on disk.
import { createHash, randomBytes } from 'node:crypto';
const token = () => randomBytes(32).toString('base64url');
const sha = (s) => createHash('sha256').update(s).digest('base64url');
const shape = /^[A-Za-z0-9_-]{43}$/;
const limit = 512;
const pendingMs = 5 * 60 * 1000;
const idleMs = 30 * 60 * 1000;
const absoluteMs = 8 * 60 * 60 * 1000;
export const cookies = { session: '__Host-valvia-stage', flow: '__Host-valvia-stage-flow' };
export const cookie = (key, value, maxAge) =>
  `${key}=${value}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;
export function readCookie(raw, key) {
  const values = (raw ?? '')
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.startsWith(key + '='));
  if (values.length !== 1) return undefined;
  const v = values[0].slice(key.length + 1);
  return shape.test(v) ? v : undefined;
}
export function unsafeUrlText(raw) {
  return raw.includes('\\') || Array.from(raw).some((c) => c.codePointAt(0) < 32 || c.codePointAt(0) === 127);
}
export function localReturn(raw) {
  if (typeof raw !== 'string' || raw.length > 1024 || !raw.startsWith('/') || raw.startsWith('//')) return '/';
  let decoded;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    return '/';
  }
  if (unsafeUrlText(decoded) || decoded.startsWith('//') || !/^\/(?!\/)/.test(decoded)) return '/';
  const url = new URL(raw, 'https://staging.valvia-echo.se');
  if (
    url.origin !== 'https://staging.valvia-echo.se' ||
    url.pathname.startsWith('/auth/') ||
    url.pathname.startsWith('/_review/')
  )
    return '/';
  // Anonymous return links preserve only numeric UI selectors. Arbitrary
  // typed queries, patient-like context, and untrusted structural identifiers
  // are not carried through the OAuth sign-in flow. The authenticated page
  // itself preserves its normal exact links.
  const allowed = new Set(['view', 'panel', 'signal', 'picture', 'teaching']);
  const safeQuery = new URLSearchParams();
  for (const [key, value] of url.searchParams) {
    if (allowed.has(key) && /^[1-9][0-9]{0,2}$/.test(value) && !safeQuery.has(key)) safeQuery.set(key, value);
  }
  return url.pathname + (safeQuery.size ? '?' + safeQuery.toString() : '');
}

export class Sessions {
  #flows = new Map();
  #sessions = new Map();
  #clock;
  constructor(clock = Date.now) {
    this.#clock = clock;
  }
  #prune(map) {
    const now = this.#clock();
    for (const [k, v] of map) if (v.expires <= now || (v.absolute !== undefined && v.absolute <= now)) map.delete(k);
  }
  begin(next, prior) {
    this.#prune(this.#flows);
    if (prior) this.#flows.delete(sha(prior));
    if (this.#flows.size >= limit) return null;
    const flow = token(),
      state = token(),
      nonce = token(),
      verifier = token();
    this.#flows.set(sha(flow), { state, nonce, verifier, next: localReturn(next), expires: this.#clock() + pendingMs });
    return { flow, state, nonce, challenge: sha(verifier) };
  }
  finish(flow, state) {
    this.#prune(this.#flows);
    if (!shape.test(flow ?? '') || !shape.test(state ?? '')) return undefined;
    const key = sha(flow),
      record = this.#flows.get(key);
    if (!record || record.state !== state) return undefined;
    this.#flows.delete(key); // one-time, including failed exchanges
    return record;
  }
  create(identity, prior) {
    this.#prune(this.#sessions);
    if (prior) this.revoke(prior);
    if (this.#sessions.size >= limit) return null;
    const id = token();
    const now = this.#clock();
    this.#sessions.set(sha(id), { identity, csrf: token(), expires: now + idleMs, absolute: now + absoluteMs });
    return id;
  }
  get(id, member) {
    this.#prune(this.#sessions);
    if (!shape.test(id ?? '')) return undefined;
    const key = sha(id),
      s = this.#sessions.get(key);
    if (!s) return undefined;
    const actor = member(s.identity);
    if (!actor) {
      this.#sessions.delete(key);
      return undefined;
    }
    s.expires = Math.min(this.#clock() + idleMs, s.absolute);
    return { actor, csrf: s.csrf };
  }
  revoke(id) {
    if (shape.test(id ?? '')) this.#sessions.delete(sha(id));
  }
}
