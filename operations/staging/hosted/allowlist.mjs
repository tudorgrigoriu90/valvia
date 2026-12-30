import { readFileSync, lstatSync } from 'node:fs';
import { issuer } from './google.mjs';
const roles = new Set(['owner', 'engineer', 'reviewer', 'viewer']);
const subject = /^[a-zA-Z0-9._-]{1,255}$/;
const email = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/;

// The root-owned file is reloaded on every request. A missing, malformed,
// linked, or unexpectedly writable file denies access rather than using a cache.
export function loadRoster(path) {
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 16384 || !!(stat.mode & 0o022))
    throw new Error('Unsafe roster');
  const list = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(list) || list.length > 32) throw new Error('Invalid roster');
  const seen = new Set();
  return list.map((r) => {
    if (
      !r ||
      Object.keys(r).length !== 3 ||
      !email.test(r.email ?? '') ||
      !subject.test(r.subject ?? '') ||
      !roles.has(r.role) ||
      seen.has(r.subject)
    )
      throw new Error('Invalid roster member');
    seen.add(r.subject);
    return r;
  });
}
export function allowedMember(list, identity) {
  if (identity.issuer !== issuer) return undefined;
  const member = list.find((r) => r.subject === identity.subject && r.email === identity.email);
  return member ? { id: member.subject, role: member.role } : undefined;
}
