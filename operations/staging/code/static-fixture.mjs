// Take an immutable, verified, in-memory snapshot before a socket is opened.
// Request input can select a Map key only; it never becomes a filesystem path.
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { fileManifest } from './manifest.mjs';
import { regularFile } from './local-paths.mjs';
import { digest } from './release.mjs';
const types = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};
export const closedHeaders = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};
export function staticSnapshot(root, expected) {
  const manifest = fileManifest(root);
  if (expected !== undefined && expected !== manifest.digest) throw new Error('Artifact mismatch');
  const files = new Map();
  for (const entry of manifest.files) {
    const bytes = readFileSync(regularFile(root, entry.path));
    if (digest(bytes) !== entry.sha256) throw new Error('Artifact changed while reading');
    const data = { bytes, type: types[extname(entry.path)] ?? 'application/octet-stream' };
    files.set('/' + entry.path, data);
    if (entry.path.endsWith('/index.html') || entry.path === 'index.html')
      files.set('/' + entry.path.slice(0, -'index.html'.length), data);
  }
  return files;
}
export function lookupStatic(files, raw) {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) return undefined;
  const pathname = decodeURIComponent(raw.split('?')[0]);
  if (
    pathname.includes('\\') ||
    pathname.includes('\0') ||
    pathname.includes('//') ||
    pathname.split('/').some((s) => s === '.' || s === '..')
  )
    return undefined;
  return files.get(pathname) ?? files.get(pathname + '/');
}
export function serveStatic(files, req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, closedHeaders).end();
    return;
  }
  const entry = lookupStatic(files, req.url);
  if (!entry) {
    res.writeHead(404, closedHeaders).end();
    return;
  }
  res.writeHead(200, { ...closedHeaders, 'Content-Type': entry.type });
  res.end(req.method === 'HEAD' ? undefined : entry.bytes);
}
