// Optional local review API, reached only after the actual gateway has validated
// transport and a current session. No endpoint can grant publish authority.
import { timingSafeEqual } from 'node:crypto';
import { origin } from './google.mjs';

function reply(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json;charset=utf-8' });
  res.end(JSON.stringify(body));
}
function sameToken(a, b) {
  return (
    typeof a === 'string' &&
    typeof b === 'string' &&
    /^[a-zA-Z0-9_-]{43}$/.test(a) &&
    /^[a-zA-Z0-9_-]{43}$/.test(b) &&
    timingSafeEqual(Buffer.from(a), Buffer.from(b))
  );
}
async function requestJson(req) {
  if (!/^application\/json(?:;\s*charset=UTF-8)?$/i.test(req.headers['content-type'] ?? '')) return undefined;
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 8192) return undefined;
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return undefined;
  }
}
export async function reviewRoute(req, res, route, session, store, revalidate) {
  if (session.actor.role !== 'owner') return reply(res, 403, { error: 'review-forbidden' });
  if (route.path === '/_review/page' && req.method === 'GET') {
    const paths = route.query.getAll('route');
    if (paths.length !== 1 || route.query.size !== 1) return reply(res, 400, { error: 'invalid-context' });
    const data = store.page(paths[0], session.actor);
    if (!data) return reply(res, 404, { error: 'unknown-context' });
    return reply(res, 200, { ...data, csrf: session.csrf });
  }
  if (route.path === '/_review/history' && req.method === 'GET') {
    const targets = route.query.getAll('target');
    if (targets.length !== 1 || route.query.size !== 1) return reply(res, 400, { error: 'invalid-context' });
    const data = store.history(targets[0], session.actor);
    if (!data) return reply(res, 404, { error: 'unknown-context' });
    return reply(res, 200, { entries: data, publicationEligible: false });
  }
  if (route.path === '/_review/decision' && req.method === 'POST' && !route.query.size) {
    if (req.headers.origin !== origin || !sameToken(req.headers['x-review-csrf'], session.csrf))
      return reply(res, 403, { error: 'invalid-provenance' });
    const p = await requestJson(req);
    if (!p) return reply(res, 400, { error: 'invalid-request' });
    const current = revalidate();
    if (
      current?.actor.role !== 'owner' ||
      current.actor.id !== session.actor.id ||
      !sameToken(current.csrf, session.csrf)
    )
      return reply(res, 403, { error: 'review-session-revoked' });
    const result = store.submit(p, current.actor);
    return reply(res, result.status, result);
  }
  return reply(res, 404, { error: 'unknown-review-route' });
}
