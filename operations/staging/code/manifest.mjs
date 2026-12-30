// Trusted build adapter utilities. Only operate on frozen, already unpacked trees.
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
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
        .sort()
        .map((k) => JSON.stringify(k) + ':' + ordered(x[k]))
        .join(',') +
      '}'
    );
  throw Error('unrepresentable input, expected plain JSON data');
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
    throw Error('missing target kind or payload');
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
          Array.from(name).some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127) ||
          name !== name.normalize('NFC')
        )
          throw Error('ambiguous file name');
        const key = relative ? relative + '/' + name : name;
        if (seen.has(key.toLowerCase())) throw Error('ambiguous case variant');
        seen.add(key.toLowerCase());
        visit(join(path, name), key);
      }
    } else {
      if (!stat.isFile() || !relative || stat.nlink !== 1) throw Error('only regular, unlinked site files allowed');
      const data = readFileSync(path);
      files.push({ path: relative, bytes: data.length, sha256: digest(data) });
    }
  }
  visit(root, '');
  if (!files.length) throw Error('empty tree');
  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  return { format: 'valvia.tree.v1', digest: digest(ordered(['valvia.tree.v1', files])), files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error('Usage: node code/manifest.mjs FROZEN_SITE_DIRECTORY [EXPECTED_TREE_DIGEST]');
  const manifest = fileManifest(process.argv[2]);
  if (process.argv[3] && process.argv[3] !== manifest.digest) throw Error('tree digest mismatch');
  process.stdout.write(JSON.stringify(manifest, null, 2) + '\n');
}
