// Explicitly synthetic loopback-only authorisation boundary. Never host this
// service on UpCloud: Google OIDC and production identity are not implemented.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileManifest } from './manifest.mjs';
import { inspectStage } from './inspect-stage.mjs';
import { FAC_ROUTE, FAC_ROW, FAC_ATLAS } from './real-targets.mjs';

const context = {
  'about.spelling': { title: 'About team heading', route: '/about/#team' },
  'reference.fac.link': { title: 'FAC Reference row', route: FAC_ROUTE + '#' + FAC_ROW },
  'atlas.frame-selector': { title: 'FAC Atlas illustrations', route: FAC_ATLAS },
};
const staticTypes = {
  '.html': 'text/html;charset=utf-8',
  '.css': 'text/css',
  '.mjs': 'text/javascript',
  '.js': 'text/javascript',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.png': 'image/png',
  '.wasm': 'application/wasm',
  '.woff2': 'font/woff2',
};
const token = () => randomBytes(24).toString('base64url');

export function addReviewShell(source, output, candidate) {
  if (existsSync(output) || resolve(output).startsWith(resolve(source) + '/'))
    throw Error('Fresh independent review root required');
  const original = fileManifest(source);
  cpSync(source, output, { recursive: true, errorOnExist: true, force: false });
  for (const name of ['review.mjs', 'review.css']) {
    if (existsSync(join(output, 'stage-' + name))) throw Error('Review assets already present');
    cpSync(fileURLToPath(new URL('../review-ui/' + name, import.meta.url)), join(output, 'stage-' + name));
  }
  const visit = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) {
        visit(p);
        continue;
      }
      if (!e.isFile() || !e.name.endsWith('.html')) continue;
      let html = readFileSync(p, 'utf8');
      if (!html.includes('data-valvia-stage="' + candidate + '"')) continue;
      html = html.replace(
        '</head>',
        '<link rel="stylesheet" href="/stage-review.css"><script type="module" src="/stage-review.mjs"></script></head>',
      );
      writeFileSync(p, html);
    }
  };
  visit(output);
  if (fileManifest(source).digest !== original.digest) throw Error('Base staging tree modified');
  const report = inspectStage(output);
  if (!report.ok || report.candidate !== candidate) throw Error('Review-shell inspection failed');
  return fileManifest(output);
}

export async function reviewFixture({ root, desk, simulation }) {
  if (
    simulation !== true ||
    desk.current().build.fixtureOnly !== true ||
    fileManifest(root).digest !== desk.current().build.stage
  )
    throw Error('Synthetic, exact fixture only');
  root = resolve(root);
  const session = token(),
    csrf = token();
  let active = true;
  const actor = { id: 'demo-reviewer', role: 'reviewer' };
  const headers = {
    'Cache-Control': 'no-store',
    'X-Robots-Tag': 'noindex, nofollow',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  };
  let origin;
  const server = createServer(async (req, res) => {
    const send = (status, body, type = 'application/json') => {
      res.writeHead(status, { ...headers, 'Content-Type': type });
      res.end(type === 'application/json' ? JSON.stringify(body) : body);
    };
    try {
      if (req.headers.host !== new URL(origin).host) return send(403, { error: 'wrong host' });
      const cookie = (req.headers.cookie ?? '').split(';').map((x) => x.trim());
      if (!active || !cookie.includes('fixture-session=' + session))
        return send(401, { error: 'fixture sign-in required' });
      const url = new URL(req.url, origin);
      const current = desk.current();
      if (url.pathname === '/_review/current' && req.method === 'GET') {
        return send(200, {
          candidate: current.candidate,
          lane: current.lane,
          csrf,
          items: current.review.targets.map((t) => ({
            id: t.id,
            status: t.status,
            version: t.version,
            ...context[t.id],
          })),
        });
      }
      if (url.pathname === '/_review/decisions' && req.method === 'POST') {
        if (req.headers.origin !== origin || req.headers['x-review-csrf'] !== csrf)
          return send(403, { error: 'wrong origin or session' });
        if (req.headers['content-type'] !== 'application/json') return send(422, { error: 'JSON expected' });
        let body = '';
        for await (const chunk of req) {
          body += chunk;
          if (Buffer.byteLength(body) > 4096) return send(422, { error: 'request too large' });
        }
        const data = JSON.parse(body);
        if (
          !data ||
          typeof data !== 'object' ||
          Array.isArray(data) ||
          Object.keys(data).sort().join(',') !== 'action,candidate,note,target,version' ||
          !Object.hasOwn(context, data.target) ||
          !Number.isSafeInteger(data.version) ||
          typeof data.note !== 'string' ||
          data.note.length > 1000 ||
          !['approved', 'changes', 'investigate', 'rejected', 'comment'].includes(data.action)
        )
          return send(422, { error: 'invalid review' });
        const item = current.review.targets.find((t) => t.id === data.target);
        if (data.candidate !== current.candidate || item?.version !== data.version)
          return send(409, { error: 'candidate or target changed' });
        // A local fixture cannot clear release approval; never accept real role
        // or CI authority from the client. A risk-labelled blocking action escalates.
        desk.review({ ...data, level: data.action === 'changes' ? 'unknown' : undefined }, actor);
        return send(200, { simulation: true });
      }
      if (url.pathname.startsWith('/_review/')) return send(404, { error: 'unknown endpoint' });
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(405, { error: 'method denied' });
      const pathname = decodeURIComponent(url.pathname);
      const file = resolve(root, '.' + pathname);
      if (file !== root && !file.startsWith(root + '/')) return send(404, { error: 'not found' });
      const path = statSync(file).isDirectory() ? join(file, 'index.html') : file;
      res.writeHead(200, { ...headers, 'Content-Type': staticTypes[extname(path)] ?? 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : readFileSync(path));
    } catch {
      if (!res.headersSent) send(422, { error: 'fixture request rejected' });
      else res.end();
    }
  });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ok);
  });
  origin = 'http://127.0.0.1:' + server.address().port;
  return {
    origin,
    cookie: { name: 'fixture-session', value: session, url: origin, httpOnly: true, sameSite: 'Strict' },
    revoke: () => {
      active = false;
    },
    close: () => new Promise((ok) => server.close(ok)),
  };
}
