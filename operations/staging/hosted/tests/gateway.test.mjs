import assert from 'node:assert/strict';
import { test } from 'node:test';
import { request } from 'node:http';
import { gateway } from '../gateway.mjs';
import { GoogleProvider, issuer, origin } from '../google.mjs';
import { Sessions, cookies, localReturn } from '../sessions.mjs';
import { allowedMember } from '../allowlist.mjs';
import { ReviewStore } from '../review-store.mjs';
import { targetDigest } from '../../code/manifest.mjs';
const identity = { issuer, subject: 'synthetic-owner-123', email: 'synthetic-owner@gmail.com' };
const initialRoster = [{ subject: identity.subject, email: identity.email, role: 'owner' }];
const files = new Map([
  ['/', { bytes: Buffer.from('PRIVATE PAGE'), type: 'text/html;charset=utf-8' }],
  ['/image.png', { bytes: Buffer.from('PRIVATE IMAGE'), type: 'image/png' }],
  ['/404.html', { bytes: Buffer.from('PRIVATE ERROR'), type: 'text/html;charset=utf-8' }],
]);
function co(response, name) {
  return response.headers['set-cookie']?.find((c) => c.startsWith(name + '='))?.split(';')[0];
}
async function isolated(t, review, workspace) {
  let roster = initialRoster;
  let granted = identity;
  let exchanges = 0;
  const pending = new Map();
  const provider = {
    authorization(flow) {
      pending.set(flow.state, flow);
      return 'https://accounts.google.com/o/oauth2/v2/auth?state=' + flow.state;
    },
    async exchange(code, verifier, nonce) {
      exchanges++;
      assert.equal(code, 'synthetic-code');
      assert.equal(verifier.length, 43);
      assert.equal(nonce.length, 43);
      return granted;
    },
  };
  const server = gateway({
    provider,
    member: (i) => allowedMember(roster, i),
    mayEnroll: (e) => e === identity.email,
    files,
    review,
    workspace,
  });
  await new Promise((ok, fail) => {
    server.once('error', fail);
    server.listen(0, '127.0.0.1', ok);
  });
  t.after(() => new Promise((ok) => server.close(ok)));
  async function send(path, { method = 'GET', headers = {}, body } = {}) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port: server.address().port,
          path,
          method,
          headers: { Host: new URL(origin).host, 'X-Forwarded-Proto': 'https', ...headers },
        },
        (res) => {
          let output = '';
          res.on('data', (c) => {
            output += c;
          });
          res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: output }));
        },
      );
      req.on('error', reject);
      req.end(body);
    });
  }
  async function flow(next = '/') {
    const begin = await send('/auth/start?next=' + encodeURIComponent(next));
    assert.equal(begin.status, 303);
    assert.match(begin.headers['set-cookie'][0], /; Path=\/; Secure; HttpOnly; SameSite=Lax;/);
    assert.doesNotMatch(begin.headers['set-cookie'][0], /Domain=/i);
    const state = new URL(begin.headers.location).searchParams.get('state');
    return { qr: '/auth/callback?state=' + state + '&code=synthetic-code', session: co(begin, cookies.flow) };
  }
  async function login(next) {
    const f = await flow(next);
    const res = await send(f.qr, { headers: { Cookie: f.session } });
    return { res, session: co(res, cookies.session), f };
  }
  return {
    send,
    flow,
    login,
    setRoster: (r) => {
      roster = r;
    },
    setIdentity: (i) => {
      granted = i;
    },
    exchanges: () => exchanges,
  };
}

test('real Google provider emits exact redirect, scopes, nonce, state and S256 PKCE without requesting offline access', () => {
  const provider = new GoogleProvider({ clientId: 'synthetic.apps.googleusercontent.com', clientSecret: 'never-real' });
  const url = new URL(
    provider.authorization({ state: 'test-state', nonce: 'test-nonce', challenge: 'test-challenge' }),
  );
  assert.equal(url.origin, 'https://accounts.google.com');
  for (const [k, v] of Object.entries({
    redirect_uri: origin + '/auth/callback',
    response_type: 'code',
    access_type: 'online',
    scope: 'openid email',
    state: 'test-state',
    nonce: 'test-nonce',
    code_challenge_method: 'S256',
    code_challenge: 'test-challenge',
  }))
    assert.equal(url.searchParams.get(k), v);
});
test('all static, API and error paths require authentication; only liveness is content-free', async (t) => {
  const { send } = await isolated(t);
  for (const path of [
    '/',
    '/image.png',
    '/404.html',
    '/_review/current',
    '/_workspace/',
    '/_workspace/ui.mjs',
    '/_release/authorize',
    '/unknown',
    '/%2e%2e/image.png',
  ]) {
    const res = await send(path);
    assert.equal(res.status, 401);
    assert.equal(res.body, '');
    assert.equal(res.headers['cache-control'], 'no-store');
    assert.equal(res.headers['x-robots-tag'], 'noindex, nofollow');
  }
  const res = await send('/', { headers: { Accept: 'text/html' } });
  assert.equal(res.status, 401);
  assert.match(res.body, /Continue with Google/);
  assert.doesNotMatch(res.body, /PRIVATE PAGE/);
  const health = await send('/_health');
  assert.equal(health.status, 204);
  assert.equal(health.body, '');
  for (const h of [
    { Host: '192.0.2.1' },
    { 'X-Forwarded-Proto': 'http' },
    { 'X-Forwarded-Email': identity.email },
    { Authorization: 'Bearer bogus' },
  ])
    assert.equal((await send('/_health', { headers: h })).status, 403);
});
test('OAuth state is browser-bound and one-use; wrong and repeated callback rejected', async (t) => {
  const { send, flow, exchanges } = await isolated(t);
  const f = await flow('/image.png');
  assert.equal((await send(f.qr)).status, 403);
  assert.equal((await send(f.qr + '&state=duplicate', { headers: { Cookie: f.session } })).status, 403);
  assert.equal(exchanges(), 0);
  const ok = await send(f.qr, { headers: { Cookie: f.session } });
  assert.equal(ok.status, 303);
  assert.equal(ok.headers.location, '/image.png');
  assert.equal((await send(f.qr, { headers: { Cookie: f.session } })).status, 403);
  assert.equal(exchanges(), 1);
});
test('signed-in snapshot routes, no authorisation endpoint, cookie rotation and revocation', async (t) => {
  const { send, login, setRoster } = await isolated(t);
  const { res, session } = await login('/image.png');
  assert.equal(res.status, 303);
  const headers = { Cookie: session };
  for (const [path, content] of [
    ['/', 'PRIVATE PAGE'],
    ['/image.png', 'PRIVATE IMAGE'],
    ['/404.html', 'PRIVATE ERROR'],
  ]) {
    const result = await send(path, { headers });
    assert.equal(result.status, 200);
    assert.equal(result.body, content);
    assert.match(result.headers['content-security-policy'], /connect-src 'self'/);
  }
  for (const path of ['/unknown', '/%2e%2e/image.png', '/a%2f%2fimage.png', '/_release/authorize', '/_review/current'])
    assert.equal((await send(path, { headers })).status, 404);
  assert.equal((await send('/image.png', { method: 'POST', headers })).status, 405);
  assert.equal((await send('/', { headers: { Cookie: session + '; ' + session } })).status, 401);
  setRoster([]);
  assert.equal((await send('/image.png', { headers })).status, 401);
  setRoster(initialRoster);
  assert.equal((await send('/image.png', { headers })).status, 401);
});
test('unapproved Google account and pending enrollment never receive a session', async (t) => {
  const { login, setIdentity, setRoster } = await isolated(t);
  setIdentity({ ...identity, email: 'unapproved@gmail.com' });
  const other = await login();
  assert.equal(other.res.status, 403);
  assert.equal(other.session, undefined);
  setIdentity(identity);
  setRoster([]);
  const pending = await login();
  assert.equal(pending.res.status, 403);
  assert.match(pending.res.body, /Enrollment pending/);
  assert.equal(pending.session, undefined);
});
test('logout requires same-origin CSRF and removes only staging session', async (t) => {
  const { login, send } = await isolated(t);
  const { session } = await login();
  const h = { Cookie: session };
  const account = await send('/auth/session', { headers: h });
  const csrf = account.body.match(/name="csrf" value="([A-Za-z0-9_-]+)"/)[1];
  const headers = { ...h, Origin: origin, 'Content-Type': 'application/x-www-form-urlencoded' };
  assert.equal((await send('/auth/logout', { method: 'GET', headers })).status, 403);
  assert.equal(
    (
      await send('/auth/logout', {
        method: 'POST',
        headers: { ...headers, Origin: 'https://valvia-echo.se' },
        body: 'csrf=' + csrf,
      })
    ).status,
    403,
  );
  assert.equal((await send('/auth/logout', { method: 'POST', headers, body: 'csrf=wrong' })).status, 403);
  const result = await send('/auth/logout', { method: 'POST', headers, body: 'csrf=' + csrf });
  assert.equal(result.status, 303);
  assert.equal(result.headers['clear-site-data'], '"cache", "storage"');
  assert.doesNotMatch(result.headers['clear-site-data'], /cookies/);
  assert.equal((await send('/', { headers: h })).status, 401);
});
test('sessions expire idle and absolutely; flow expires; only safe local return paths', () => {
  let now = 0;
  const sessions = new Sessions(() => now);
  const member = () => ({ id: identity.subject, role: 'owner' });
  const f = sessions.begin('/about/');
  now += 300001;
  assert.equal(sessions.finish(f.flow, f.state), undefined);
  const a = sessions.create(identity);
  now += 1800001;
  assert.equal(sessions.get(a, member), undefined);
  now = 0;
  const b = sessions.create(identity);
  for (let i = 0; i < 17; i++) {
    now += 29 * 60 * 1000;
    if (now < 8 * 60 * 60 * 1000) assert.ok(sessions.get(b, member));
  }
  assert.equal(sessions.get(b, member), undefined);
  for (const path of [
    '//evil.example',
    'https://evil.example/',
    '/%2f%2fevil.example',
    '/\\evil.example',
    '/auth/callback?code=x',
    '/_review/current',
    '/a%0Ab',
    '/%ZZ',
  ])
    assert.equal(localReturn(path), '/');
  assert.equal(localReturn('/measurement-atlas/rv-fac-adult/?view=2'), '/measurement-atlas/rv-fac-adult/?view=2');
});

test('optional review API requires exact session role, origin, CSRF, candidate context; no release endpoint', async (t) => {
  const target = {
    id: 'page:fixture',
    kind: 'page',
    route: '/',
    anchor: 'main',
    digest: 'c'.repeat(64),
    required: true,
    scope: 'synthetic',
    dependsOn: [],
  };
  const expected = {
    candidate: 'fixture-only',
    stage: 'a'.repeat(64),
    graph: targetDigest('target-census', { entries: [target] }),
    revision: 'b'.repeat(40),
  };
  const census = {
    schema: 'valvia.target-census.v1',
    publicationEligible: false,
    independentScopeVerified: false,
    candidate: expected.candidate,
    stage: expected.stage,
    graphDigest: expected.graph,
    revision: expected.revision,
    targets: [target],
  };
  const review = new ReviewStore({ filename: ':memory:', expected, census });
  t.after(() => review.close());
  const { send, login, setRoster } = await isolated(t, review);
  assert.equal((await send('/_review/page?route=%2F')).status, 401);
  const { session } = await login();
  const headers = { Cookie: session };
  const result = await send('/_review/page?route=%2F', { headers });
  const state = JSON.parse(result.body);
  assert.equal(result.status, 200);
  assert.equal(state.publicationEligible, false);
  assert.equal(state.targets[0].id, target.id);
  const post = {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json', Origin: origin, 'X-Review-CSRF': state.csrf },
    body: JSON.stringify({
      candidate: expected.candidate,
      graph: expected.graph,
      digest: target.digest,
      target: target.id,
      version: 0,
      key: 'synthetic-request-00000001',
      action: 'changes',
      note: 'Synthetic fixture only',
    }),
  };
  assert.equal(
    (await send('/_review/decision', { ...post, headers: { ...post.headers, Origin: 'https://other.invalid' } }))
      .status,
    403,
  );
  assert.equal(
    (await send('/_review/decision', { ...post, headers: { ...post.headers, 'X-Review-CSRF': 'invalid' } })).status,
    403,
  );
  assert.equal(
    (await send('/_review/decision', { ...post, headers: { ...post.headers, 'X-Valvia-Role': 'owner' } })).status,
    403,
  );
  assert.equal((await send('/_review/decision', post)).status, 200);
  const history = await send('/_review/history?target=page%3Afixture', { headers });
  assert.equal(JSON.parse(history.body).entries[0].note, 'Synthetic fixture only');
  assert.equal((await send('/_release/authorize', post)).status, 404);
  setRoster([{ ...initialRoster[0], role: 'viewer' }]);
  assert.equal((await send('/_review/page?route=%2F', { headers })).status, 403);
  assert.equal((await send('/_review/decision', post)).status, 403);
  assert.equal((await send('/', { headers })).status, 200);
});

test('workspace stays off by default and cannot shadow any candidate bytes', async (t) => {
  const { send, login } = await isolated(t);
  const { session } = await login();
  const headers = { Cookie: session };
  assert.equal((await send('/_workspace/', { headers })).status, 404);
  assert.doesNotMatch((await send('/auth/session', { headers })).body, /_workspace/);
  assert.throws(() => gateway({ files: new Map([['/_workspace/index.html', {}]]) }), /Reserved/);
  assert.throws(
    () =>
      gateway({
        files,
        workspace: () => {
          throw new Error('unreachable');
        },
      }),
    /verified review/,
  );
});

test('owner can use a separate workspace through account navigation without altering the candidate', async (t) => {
  const handler = (_req, res, _route, current, revalidate) => {
    assert.equal(current.actor.id, revalidate().actor.id);
    res.writeHead(current.actor.role === 'owner' ? 200 : 403).end();
  };
  const { send, login, setRoster } = await isolated(t, {}, handler);
  assert.equal((await send('/_workspace/')).status, 401);
  assert.equal((await login('/_workspace/ui.mjs')).res.headers.location, '/');
  const { res, session } = await login('/_workspace/');
  assert.equal(res.headers.location, '/_workspace/');
  const headers = { Cookie: session };
  assert.match((await send('/auth/session', { headers })).body, /href="\/_workspace\/"/);
  assert.equal((await send('/_workspace/', { headers })).status, 200);
  assert.equal((await send('/%5Fworkspace/', { headers })).status, 404);
  assert.equal((await send('/', { headers })).body, 'PRIVATE PAGE');
  setRoster([{ ...initialRoster[0], role: 'viewer' }]);
  assert.doesNotMatch((await send('/auth/session', { headers })).body, /_workspace/);
  assert.equal((await send('/_workspace/', { headers })).status, 403);
  setRoster([]);
  assert.equal((await send('/_workspace/', { headers })).status, 401);
});
