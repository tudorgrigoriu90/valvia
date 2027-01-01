// Private valvia-review-workspace. Mounted only by explicit, separately verified entry points.
import { readFileSync } from 'node:fs';
import { createHash, timingSafeEqual } from 'node:crypto';
import { PrototypeStore } from './prototype-store.mjs';
import { projectPage } from './page-projection.mjs';
import { validateTargetCensus } from '../../code/compare-target-censuses.mjs';

const db = '/var/lib/valvia-staging-workspace/prototypes.sqlite';
const origin = 'https://staging.valvia-echo.se';
const root = '/_workspace/';
const artHash = '035c28329c05b359a505258ca182cfba1d8f53028989464749b2ee305bd181f4';
const hash = (x) => createHash('sha256').update(x).digest('hex');
const need = (condition) => {
  if (!condition) throw new Error('Unverified private workspace configuration');
};
const exact = (obj, keys) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.keys(obj).length === keys.length &&
  keys.every((key) => Object.hasOwn(obj, key));
const text = (s, max) => typeof s === 'string' && s.trim().length && s.length <= max && s.isWellFormed();
const asset = (name) => readFileSync(new URL(name, import.meta.url));
const csp =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; worker-src 'none'";
const fields = ['id', 'revision', 'title', 'question', 'renderer', 'body', 'archived'];
const renderers = new Set(['text', 'fac', 'fac-detail', 'library']);
function prepare(catalog, expected, rendererDigest) {
  need(
    exact(catalog, ['schema', 'candidate', 'graph', 'stage', 'items']) &&
      catalog.schema === 'valvia-review-workspace.v1' &&
      catalog.candidate === expected.candidate &&
      catalog.graph === expected.graph &&
      catalog.stage === expected.stage &&
      Array.isArray(catalog.items) &&
      catalog.items.length <= 256,
  );
  const groups = new Map();
  for (const record of catalog.items) {
    need(
      exact(record, fields) &&
        text(record.id, 96) &&
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(record.id) &&
        Number.isSafeInteger(record.revision) &&
        record.revision > 0 &&
        text(record.title, 140) &&
        text(record.question, 360) &&
        text(record.body, 3200) &&
        typeof record.archived === 'boolean' &&
        renderers.has(record.renderer),
    );
    // Archive status is a lifecycle transition. Content and renderer identity are immutable.
    const digest = hash(
      JSON.stringify([
        'valvia-review-workspace.renderer.1',
        artHash,
        rendererDigest,
        ...fields.slice(0, -1).map((field) => record[field]),
      ]),
    );
    if (!groups.has(record.id)) groups.set(record.id, []);
    groups.get(record.id).push({ ...record, digest });
  }
  need(groups.size <= 128);
  const items = [],
    priorItems = [],
    records = [];
  for (const rows of groups.values()) {
    rows.sort((a, b) => b.revision - a.revision);
    for (const [index, row] of rows.entries()) {
      const { id, revision, digest, archived } = row;
      need(revision === rows.length - index && (index === 0 || archived));
      (index === 0 ? items : priorItems).push({ id, revision, digest, archived });
      records.push(row);
    }
  }
  return { items, priorItems, records };
}
function verifiedRoutes(census, expected) {
  validateTargetCensus(census);
  need(
    census.candidate === expected.candidate &&
      census.revision === expected.revision &&
      census.stage === expected.stage &&
      census.graphDigest === expected.graph,
  );
  const byRoute = new Map();
  for (const target of census.targets.filter((t) => t.required)) {
    const r = target.route;
    need(
      text(r, 1500) &&
        r.startsWith('/') &&
        !r.startsWith('//') &&
        !/[?#\\\s%]/.test(r) &&
        new URL(r, origin).pathname === r &&
        !/^\/(?:auth|_workspace|_review|_release|internal-source)(?:\/|$)/.test(r),
    );
    if (!byRoute.has(r)) byRoute.set(r, []);
    byRoute.get(r).push(target);
  }
  return byRoute;
}
function equal(a, b) {
  const valid = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
  return valid(a) && valid(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
}
async function parseBody(req) {
  if (!/^application\/json(?:;\s*charset=UTF-8)?$/i.test(req.headers['content-type'] || '')) return;
  const parts = [];
  let size = 0;
  for await (const part of req) {
    if ((size += part.length) > 8192) return;
    parts.push(part);
  }
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(parts)));
  } catch {
    return;
  }
}
// The exact root-owned art bundle is validated by hash before these fixed
// image routes are created. No response JSON can supply a browser URL.
const artNames = [
  'logo',
  'ed',
  'ed-zoom',
  'ed-clean',
  'ed-clean-zoom',
  'ed-labels',
  'ed-labels-zoom',
  'es',
  'es-zoom',
  'es-clean',
  'es-clean-zoom',
  'es-labels',
  'es-labels-zoom',
];
function addArtFiles(files, art) {
  if (!art) return;
  const parsed = JSON.parse(art.toString('utf8'));
  need(exact(parsed, ['schema', ...artNames]) && parsed.schema === 'valvia-review-workspace.art.v1');
  for (const name of artNames) {
    const value = parsed[name];
    const prefix = 'data:image/svg+xml;base64,';
    need(typeof value === 'string' && value.startsWith(prefix));
    const encoded = value.slice(prefix.length);
    const bytes = Buffer.from(encoded, 'base64');
    need(bytes.length > 0 && bytes.length < 65536 && bytes.toString('base64') === encoded);
    files.set(root + 'art/' + name + '.svg', ['image/svg+xml', bytes]);
  }
}
function reply(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json;charset=utf-8' });
  res.end(JSON.stringify(data));
}
function failure(res, status) {
  return reply(res, status, { error: 'workspace-unavailable' });
}
function privateHeaders(res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Security-Policy', csp);
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Robots-Tag', 'noindex,nofollow');
}
export function openWorkspace(options) {
  need(Buffer.isBuffer(options.art) && hash(options.art) === artHash);
  return createWorkspace(options, (descriptors) => new PrototypeStore({ filename: db, ...descriptors }));
}
// The second argument is a test seam. Hosted entry points only call openWorkspace.
export function createWorkspace({ review, census, expected, catalog, art }, makeStore) {
  need(review && typeof review.page === 'function');
  const byRoute = verifiedRoutes(census, expected);
  const html = asset('index.html'),
    script = asset('ui.mjs'),
    style = asset('ui.css');
  const rendererDigest = hash(JSON.stringify([hash(html), hash(script), hash(style)]));
  const { items, priorItems, records } = prepare(catalog, expected, rendererDigest);
  const noArt = art === undefined && records.every((r) => !r.renderer.startsWith('fac'));
  need(noArt || (Buffer.isBuffer(art) && hash(art) === artHash));
  const files = new Map([
    [root, ['text/html;charset=utf-8', html]],
    [root + 'ui.mjs', ['text/javascript;charset=utf-8', script]],
    [root + 'ui.css', ['text/css;charset=utf-8', style]],
    [root + 'art', ['application/json;charset=utf-8', art ?? '{}']],
  ]);
  addArtFiles(files, art);
  const store = makeStore({ items, priorItems });
  const binding = { candidate: expected.candidate, stage: expected.stage, graph: expected.graph };
  const routes = Array.from(byRoute, ([route, targets]) => ({ route, count: targets.length }));
  return async function workspace(req, res, route, session, revalidate) {
    privateHeaders(res);
    if (session?.actor?.role !== 'owner') return failure(res, 403);
    const { path, query } = route;
    if (path !== root + 'page' && query.size) return failure(res, 400);
    if (req.method === 'GET') {
      if (files.has(path)) {
        const [type, body] = files.get(path);
        if (type === 'image/svg+xml') res.setHeader('Content-Security-Policy', "sandbox; default-src 'none'");
        res.writeHead(200, { 'Content-Type': type });
        return res.end(body);
      }
      if (path === root + 'access') return reply(res, 200, { ...binding, publicationEligible: false });
      if (path === root + 'data') {
        return reply(res, 200, {
          ...binding,
          publicationEligible: false,
          csrf: session.csrf,
          records,
          states: store.read(),
          routes,
        });
      }
      if (path === root + 'page') {
        const values = query.getAll('route');
        if (values.length !== 1 || query.size !== 1) return failure(res, 400);
        const r = values[0];
        if (!byRoute.has(r)) return failure(res, 404);
        const packet = review.page(r, session.actor);
        return reply(res, 200, projectPage(packet, { ...binding, route: r, targets: byRoute.get(r) }));
      }
      return failure(res, 404);
    }
    if (req.method !== 'POST' || path !== root + 'decision') return failure(res, 405);
    if (req.headers.origin !== origin || !equal(req.headers['x-workspace-csrf'], session.csrf))
      return failure(res, 403);
    const body = await parseBody(req);
    if (!body || (body.action === 'approved' && body.note !== '')) return failure(res, 400);
    const current = revalidate();
    if (current?.actor?.role !== 'owner' || current.actor.id !== session.actor.id || !equal(current.csrf, session.csrf))
      return failure(res, 403);
    const result = store.submit(body, current.actor);
    return reply(res, result.status, result);
  };
}
