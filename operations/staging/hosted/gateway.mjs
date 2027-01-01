// Actual authenticated gateway; dependency injection here exists only for isolated tests.
// The production entry point always supplies the Google provider and an immutable verified build.
import { createServer } from 'node:http';
import { timingSafeEqual, createHash } from 'node:crypto';
import { cookies, cookie, readCookie, localReturn, unsafeUrlText, Sessions } from './sessions.mjs';
import { origin, issuer } from './google.mjs';
import { reviewRoute } from './review-api.mjs';
import { closedHeaders, serveStatic, lookupStatic } from '../code/static-fixture.mjs';

const host = new URL(origin).host;
const extraHeaders = {
  ...closedHeaders,
  'Content-Security-Policy':
    "connect-src 'self'; form-action 'self'; base-uri 'self'; frame-ancestors 'self'; object-src 'none'",
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};
const authStyle =
  'body{font:1rem/1.6 system-ui,sans-serif;max-width:38rem;padding:2rem;margin:auto;color:#10243b;background:#fafbfc}button,a{font:inherit}button{padding:.75rem 1rem}header{font-weight:bold;color:#183346}';
const authCssHash = createHash('sha256').update(authStyle).digest('base64');
const htmlEscape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
function html(res, status, title, safeBody) {
  res.writeHead(status, {
    'Content-Type': 'text/html;charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; script-src 'none'; style-src 'sha256-${authCssHash}'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`,
  });
  res.end(
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>' +
      title +
      '</title><style>' +
      authStyle +
      '</style></head><body><header>Valvia private staging</header><main><h1>' +
      title +
      '</h1>' +
      safeBody +
      '</main></body></html>',
  );
}
function denial(res) {
  html(
    res,
    403,
    'Access denied',
    '<p>This Google account has not been enrolled for staging.</p><p><a href="/auth/start">Choose another account</a></p>',
  );
}
function redirect(res, location) {
  res.writeHead(303, { Location: location }).end();
}
function blank(res, status) {
  res.writeHead(status).end();
}
function authIdentityHeader(req) {
  const forbidden = [
    'x-auth-request-user',
    'x-auth-request-email',
    'x-auth-request-groups',
    'x-forwarded-user',
    'x-forwarded-email',
    'x-forwarded-groups',
    'x-remote-user',
    'remote-user',
    'x-valvia-role',
    'x-valvia-user',
    'authorization',
    'proxy-authorization',
  ];
  return forbidden.some((header) => req.headers[header] !== undefined);
}
function permittedTransport(req) {
  const remote = req.socket.remoteAddress;
  return (
    remote === '127.0.0.1' &&
    req.headers.host === host &&
    req.headers['x-forwarded-proto'] === 'https' &&
    !authIdentityHeader(req)
  );
}
function requestPath(raw) {
  if (
    typeof raw !== 'string' ||
    raw.length > 4096 ||
    !raw.startsWith('/') ||
    raw.startsWith('//') ||
    unsafeUrlText(raw)
  )
    return undefined;
  // Match exact literal auth routes only; encoded separators, dot segments and
  // absolute forms cannot route into them. The static helper validates its own paths.
  const split = raw.indexOf('?');
  return {
    path: split < 0 ? raw : raw.slice(0, split),
    query: new URLSearchParams(split < 0 ? '' : raw.slice(split + 1)),
  };
}
function validReturn(raw, files, workspace) {
  if (workspace && raw === '/_workspace/') return raw;
  const next = localReturn(raw);
  return lookupStatic(files, next) ? next : '/';
}
function loginPage(req, res, files, workspace) {
  if (req.method !== 'GET' || !(req.headers.accept ?? '').includes('text/html')) return blank(res, 401);
  const next = encodeURIComponent(validReturn(req.url, files, workspace));
  html(
    res,
    401,
    'Sign in',
    '<p>This is a private review environment, not the live site.</p><p><a href="/auth/start?next=' +
      next +
      '">Continue with Google</a></p>',
  );
}
function safeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const l = Buffer.from(a),
    r = Buffer.from(b);
  return l.length === r.length && timingSafeEqual(l, r);
}
async function form(req) {
  if (!/^application\/x-www-form-urlencoded(?:;\s*charset=UTF-8)?$/i.test(req.headers['content-type'] ?? ''))
    return undefined;
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 1024) return undefined;
  }
  return new URLSearchParams(body);
}
function signOutPage(res, session, workspace) {
  // Browsers send Origin: null on navigation POST with no-referrer. Keep
  // same-origin provenance for the CSRF-protected logout form only.
  res.setHeader('Referrer-Policy', 'same-origin');
  html(
    res,
    200,
    'Staging account',
    '<p>You are signed in as an authorised ' +
      htmlEscape(session.actor.role) +
      '.</p>' +
      (workspace && session.actor.role === 'owner' ? '<p><a href="/_workspace/">Under Review</a></p>' : '') +
      '<p><a href="/">Return to candidate</a></p><form method="post" action="/auth/logout"><input type="hidden" name="csrf" value="' +
      htmlEscape(session.csrf) +
      '"><button type="submit">Sign out</button></form>',
  );
}
function startLogin(req, res, query, sessions, provider, files, workspace) {
  if (req.method !== 'GET') return blank(res, 405);
  const flow = sessions.begin(
    validReturn(query.get('next'), files, workspace),
    readCookie(req.headers.cookie, cookies.flow),
  );
  if (!flow) return blank(res, 429);
  res.setHeader('Set-Cookie', cookie(cookies.flow, flow.flow, 300));
  const url = provider.authorization(flow);
  if (!url.startsWith('https://accounts.google.com/')) throw new Error('Invalid authorization destination');
  redirect(res, url);
}
async function finishLogin(req, res, query, sessions, provider, member, mayEnroll) {
  if (req.method !== 'GET') return blank(res, 405);
  res.setHeader('Set-Cookie', cookie(cookies.flow, '', 0));
  const state = query.getAll('state'),
    code = query.getAll('code');
  if (state.length !== 1 || code.length !== 1 || code[0].length > 4096 || query.has('error')) return denial(res);
  const flow = sessions.finish(readCookie(req.headers.cookie, cookies.flow), state[0]);
  if (!flow) return denial(res);
  const identity = await provider.exchange(code[0], flow.verifier, flow.nonce);
  if (identity.issuer !== issuer) return denial(res);
  if (!member(identity)) {
    if (mayEnroll(identity.email)) {
      // Enrollment is deliberately separate from authorization. The owner must
      // verify this stable subject and put it in the root-owned roster. It is
      // shown only to the same allowlisted, Google-authenticated person.
      return html(
        res,
        403,
        'Enrollment pending',
        '<p>Google sign-in verified. This account does not yet have access.</p><p>Give the following stable Google account identifier to the staging administrator through your private channel.</p><p><code>' +
          htmlEscape(identity.subject) +
          '</code></p>',
      );
    }
    return denial(res);
  }
  const id = sessions.create(identity, readCookie(req.headers.cookie, cookies.session));
  if (!id) return blank(res, 429);
  res.setHeader('Set-Cookie', [cookie(cookies.flow, '', 0), cookie(cookies.session, id, 28800)]);
  redirect(res, flow.next);
}
async function endSession(req, res, sessions, id, session) {
  if (req.method !== 'POST' || req.headers.origin !== origin) return blank(res, 403);
  const data = await form(req);
  if (!data || [...data.keys()].length !== 1 || !safeEqual(data.get('csrf'), session.csrf)) return blank(res, 403);
  sessions.revoke(id);
  res.setHeader('Set-Cookie', [cookie(cookies.flow, '', 0), cookie(cookies.session, '', 0)]);
  // Do not clear cookies for the whole registered domain (Insights is independent).
  res.setHeader('Clear-Site-Data', '"cache", "storage"');
  redirect(res, '/');
}
function authenticatedRoute(req, res, route, sessions, member, files, review, workspace) {
  const { path } = route;
  const id = readCookie(req.headers.cookie, cookies.session);
  const session = sessions.get(id, member);
  if (!session) return loginPage(req, res, files, workspace);
  if (path === '/auth/session' && req.method === 'GET') return signOutPage(res, session, workspace);
  if (path === '/auth/logout') return endSession(req, res, sessions, id, session);
  if (path === '/_workspace' || path.startsWith('/_workspace/')) {
    if (!workspace) return blank(res, 404);
    return workspace(req, res, route, session, () => sessions.get(id, member));
  }
  if (review && path.startsWith('/_review/'))
    return reviewRoute(req, res, route, session, review, () => sessions.get(id, member));
  if (path.startsWith('/auth/') || path.startsWith('/_review/') || path.startsWith('/_release/'))
    return blank(res, 404);
  return serveStatic(files, req, res);
}

// The same handler is exercised by an isolated HTTPS test listener; the
// deployed entry point always uses the loopback HTTP gateway below.
export function gatewayHandler({
  provider,
  member,
  mayEnroll = () => false,
  files,
  sessions = new Sessions(),
  review,
  workspace,
}) {
  if (workspace && !review) throw new Error('Workspace requires a verified review service');
  for (const key of files.keys()) {
    if (key === '/_workspace' || key.startsWith('/_workspace/')) throw new Error('Reserved workspace route');
  }
  return async (req, res) => {
    for (const [k, v] of Object.entries(extraHeaders)) res.setHeader(k, v);
    try {
      if (!permittedTransport(req)) return blank(res, 403);
      const route = requestPath(req.url);
      if (!route) return blank(res, 400);
      const { path, query } = route;
      if (path === '/_health' && req.method === 'GET') return blank(res, 204);
      if (path === '/auth/start') return startLogin(req, res, query, sessions, provider, files, workspace);
      if (path === '/auth/callback') return await finishLogin(req, res, query, sessions, provider, member, mayEnroll);
      return await authenticatedRoute(req, res, route, sessions, member, files, review, workspace);
    } catch {
      // No callback codes, identities, paths, query strings or review detail in logs or responses.
      if (!res.headersSent) blank(res, 403);
      else res.end();
    }
  };
}

export function gateway(options) {
  const server = createServer(
    { requestTimeout: 15000, headersTimeout: 10000, maxHeaderSize: 16384 },
    gatewayHandler(options),
  );
  server.maxConnections = 64;
  return server;
}
