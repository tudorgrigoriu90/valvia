// Trusted build adapter utilities. Only operate on frozen, already unpacked trees.
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { compareCanonical, regularFile } from './local-paths.mjs';
import { digest } from './release.mjs';

// Canonical representation for JSON data parsed in this process only.
// Sort object keys, retain sequence order. Decimal typography and units that
// affect the reader must be supplied as rendered strings in the payload.
function ordered(x) {
  if (x === null || typeof x === 'boolean' || typeof x === 'string') return JSON.stringify(x);
  if (typeof x === 'number' && Number.isFinite(x) && !Object.is(x, -0)) return JSON.stringify(x);
  if (Array.isArray(x) && Object.keys(x).length === x.length && Array.from(x.keys()).every((i) => Object.hasOwn(x, i)))
    return '[' + x.map(ordered).join(',') + ']';
  if (
    x &&
    typeof x === 'object' &&
    Object.getPrototypeOf(x) === Object.prototype &&
    Reflect.ownKeys(x).length === Object.keys(x).length
  )
    return (
      '{' +
      Object.keys(x)
        .sort(compareCanonical)
        .map((k) => JSON.stringify(k) + ':' + ordered(x[k]))
        .join(',') +
      '}'
    );
  throw new Error('unrepresentable input, expected plain JSON data');
}

export function targetDigest(kind, payload) {
  if (
    !/^[a-z][a-z0-9.-]{0,80}$/.test(kind) ||
    typeof kind !== 'string' ||
    !payload ||
    typeof payload !== 'object' ||
    Array.isArray(payload) ||
    !Object.keys(payload).length
  )
    throw new Error('missing target kind or payload');
  return digest(ordered(['valvia.payload.v1', kind, payload]));
}

export function fileManifest(root) {
  const files = [],
    seen = new Set();
  function visit(path, relative) {
    const stat = lstatSync(path);
    if (stat.isDirectory()) {
      for (const raw of readdirSync(path, { encoding: 'buffer' })) {
        const name = raw.toString('utf8');
        if (
          !Buffer.from(name).equals(raw) ||
          name.includes('\\') ||
          Array.from(name).some((c) => c.codePointAt(0) < 32 || c.codePointAt(0) === 127) ||
          name !== name.normalize('NFC')
        )
          throw new Error('ambiguous file name');
        const key = relative ? relative + '/' + name : name;
        if (seen.has(key.toLowerCase())) throw new Error('ambiguous case variant');
        seen.add(key.toLowerCase());
        visit(join(path, name), key);
      }
    } else {
      if (!stat.isFile() || !relative || stat.nlink !== 1) throw new Error('only regular, unlinked site files allowed');
      const data = readFileSync(regularFile(root, relative));
      files.push({ path: relative, bytes: data.length, sha256: digest(data) });
    }
  }
  visit(root, '');
  if (!files.length) throw new Error('empty tree');
  files.sort((a, b) => compareCanonical(a.path, b.path));
  return { format: 'valvia.tree.v1', digest: digest(ordered(['valvia.tree.v1', files])), files };
}

export function verifyManifest(root, expectedDigest) {
  const manifest = fileManifest(root);
  if (expectedDigest !== undefined && manifest.digest !== expectedDigest) throw new Error('tree digest mismatch');
  return manifest;
}
