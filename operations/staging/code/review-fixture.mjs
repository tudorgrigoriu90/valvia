// Explicitly synthetic loopback-only authorisation boundary. Never host this
// service on UpCloud: Google OIDC and production identity are not implemented.
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { cpSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fileManifest } from './manifest.mjs';
import { inspectStage } from './inspect-stage.mjs';
import { FAC_ROUTE, FAC_ROW, FAC_ATLAS } from './real-targets.mjs';
import { staticSnapshot, serveStatic, closedHeaders } from './static-fixture.mjs';
import { compareCanonical, inside } from './local-paths.mjs';

const context = {
  'about.spelling': { title: 'About team heading', route: '/about/#team' },
  'reference.fac.link': { title: 'FAC Reference row', route: FAC_ROUTE + '#' + FAC_ROW },
  'atlas.frame-selector': { title: 'FAC Atlas illustrations', route: FAC_ATLAS },
};
const token = () => randomBytes(24).toString('base64url');

export function addReviewShell(source, output, candidate) {
  if (existsSync(output) || inside(source, output)) throw new Error('Fresh independent review root required');
  const original = fileManifest(source);
  cpSync(source, output, { recursive: true, errorOnExist: true, force: false });
  for (const name of ['review.mjs', 'review.css']) {
    if (existsSync(join(output, 'stage-' + name))) throw new Error('Review assets already present');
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
  if (fileManifest(source).digest !== original.digest) throw new Error('Base staging tree modified');
  const report = inspectStage(output);
  if (!report.ok || report.candidate !== candidate) throw new Error('Review-shell inspection failed');
  return fileManifest(output);
}

function sendJson(res, status, body) {
  res.writeHead(status, { ...closedHeaders, 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}
function currentPayload(current, csrf) {
  return {
    candidate: current.candidate,
    lane: current.lane,
    csrf,
    items: current.review.targets.map((t) => ({ id: t.id, status: t.status, version: t.version, ...context[t.id] })),
  };
}
async function requestData(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 4096) throw new Error('request too large');
  }
  return JSON.parse(body);
}
function validDecision(data) {
  return (
    !!data &&
    typeof data === 'object' &&
    !Array.isArray(data) &&
    Object.keys(data).sort(compareCanonical).join(',') === 'action,candidate,note,target,version' &&
    Object.hasOwn(context, data.target) &&
    Number.isSafeInteger(data.version) &&
    typeof data.note === 'string' &&
    data.note.length <= 1000 &&
    ['approved', 'changes', 'investigate', 'rejected', 'comment'].includes(data.action)
  );
}
async function decision(req, res, desk, origin, csrf, actor) {
  if (req.headers.origin !== origin || req.headers['x-review-csrf'] !== csrf)
    return sendJson(res, 403, { error: 'wrong origin or session' });
  if (req.headers['content-type'] !== 'application/json') return sendJson(res, 422, { error: 'JSON expected' });
  const data = await requestData(req);
  if (!validDecision(data)) return sendJson(res, 422, { error: 'invalid review' });
  const current = desk.current();
  const item = current.review.targets.find((t) => t.id === data.target);
  if (data.candidate !== current.candidate || item?.version !== data.version)
    return sendJson(res, 409, { error: 'candidate or target changed' });
  desk.review({ ...data, level: data.action === 'changes' ? 'unknown' : undefined }, actor);
  return sendJson(res, 200, { simulation: true });
}
export async function reviewFixture({ root, desk, simulation }) {
  if (simulation !== true || desk.current().build.fixtureOnly !== true)
    throw new Error('Synthetic, exact fixture only');
  const files = staticSnapshot(root, desk.current().build.stage);
  const session = token(),
    csrf = token();
  let active = true;
  const actor = { id: 'demo-reviewer', role: 'reviewer' };
  let origin;
  const server = createServer(async (req, res) => {
    try {
      if (req.headers.host !== new URL(origin).host) return sendJson(res, 403, { error: 'wrong host' });
      const cookie = (req.headers.cookie ?? '').split(';').map((x) => x.trim());
      if (!active || !cookie.includes('fixture-session=' + session))
        return sendJson(res, 401, { error: 'fixture sign-in required' });
      const url = new URL(req.url, origin);
      if (url.pathname === '/_review/current' && req.method === 'GET')
        return sendJson(res, 200, currentPayload(desk.current(), csrf));
      if (url.pathname === '/_review/decisions' && req.method === 'POST')
        return await decision(req, res, desk, origin, csrf, actor);
      if (url.pathname.startsWith('/_review/')) return sendJson(res, 404, { error: 'unknown endpoint' });
      return serveStatic(files, req, res);
    } catch {
      if (!res.headersSent) sendJson(res, 422, { error: 'fixture request rejected' });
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
