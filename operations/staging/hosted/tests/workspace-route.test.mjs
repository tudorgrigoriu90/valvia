import assert from 'node:assert/strict';
import test from 'node:test';
import { Readable } from 'node:stream';
import { readFileSync } from 'node:fs';
import { targetDigest } from '../../code/manifest.mjs';
import { ReviewStore } from '../review-store.mjs';
import { PrototypeStore } from '../workspace/prototype-store.mjs';
import { createWorkspace } from '../workspace/route.mjs';

const origin = 'https://staging.valvia-echo.se';
const owner = { actor: { id: 'example-owner', role: 'owner' }, csrf: 'x'.repeat(43) };
const viewer = { actor: { id: 'other', role: 'viewer' }, csrf: owner.csrf };
const target = {
  id: 'fac:example',
  route: '/fac/',
  kind: 'atlas-frame',
  anchor: '13C',
  scope: 'frame',
  digest: 'c'.repeat(64),
  dependsOn: [],
  required: true,
};
const census = {
  schema: 'valvia.target-census.v1',
  candidate: 'example',
  stage: '1'.repeat(64),
  revision: 'a'.repeat(40),
  graphDigest: targetDigest('target-census', { entries: [target] }),
  targets: [target],
  publicationEligible: false,
  independentScopeVerified: false,
};
const expected = {
  candidate: census.candidate,
  stage: census.stage,
  graph: census.graphDigest,
  revision: census.revision,
};
const record = {
  id: 'example',
  revision: 1,
  renderer: 'text',
  title: 'Example',
  body: 'Proposed text',
  question: 'Review?',
  archived: false,
};
const catalog = {
  schema: 'valvia-review-workspace.v1',
  candidate: census.candidate,
  graph: expected.graph,
  stage: census.stage,
  items: [record],
};
function fixture(t) {
  const review = new ReviewStore({ census, expected, filename: ':memory:' });
  t.after(() => review.close());
  function makeStore(opts) {
    const store = new PrototypeStore({ filename: ':memory:', ...opts });
    t.after(() => store.close());
    return store;
  }
  const opts = { census, review, expected, catalog };
  const handler = createWorkspace(opts, makeStore);
  async function send(path, { body, actor = owner, again = actor, headers = {}, method } = {}) {
    const url = new URL('/_workspace/' + path, origin);
    const req = Readable.from(body ? [Buffer.from(JSON.stringify(body))] : []);
    req.method = method || (body ? 'POST' : 'GET');
    req.headers = { origin, 'content-type': 'application/json', 'x-workspace-csrf': owner.csrf, ...headers };
    const result = { headers: {} };
    const res = {
      setHeader(k, v) {
        result.headers[k] = v;
      },
      writeHead(status, h) {
        result.status = status;
        Object.assign(result.headers, h);
        return this;
      },
      end(content) {
        result.data = result.headers['Content-Type'].startsWith('application/json')
          ? JSON.parse(content)
          : String(content);
      },
    };
    await handler(req, res, { path: url.pathname, query: url.searchParams }, actor, () => again);
    return result;
  }
  async function approval() {
    const { id, digest, revision, version } = (await send('data')).data.states[0];
    return {
      id,
      digest,
      revision,
      version,
      key: 'one-key-'.repeat(4),
      action: 'approved',
      note: '',
      context: 'v1 · Proposal',
    };
  }
  return { send, approval, opts, makeStore };
}
test('all workspace surfaces require owner identity and private responses', async (t) => {
  const { send } = fixture(t);
  for (const path of ['', 'access', 'data', 'ui.mjs', 'ui.css', 'art', 'page?route=%2Ffac%2F']) {
    assert.equal((await send(path, { actor: viewer })).status, 403);
    const result = await send(path);
    assert.equal(result.status, 200);
    assert.match(result.headers['Cache-Control'], /no-store/);
    assert.doesNotMatch(result.headers['Content-Security-Policy'], /unsafe-inline|unsafe-eval/);
    assert.equal(result.headers['X-Frame-Options'], 'DENY');
  }
  for (const path of ['art/logo.svg', 'art/ed.svg', 'art/unknown.svg']) {
    assert.equal((await send(path, { actor: viewer })).status, 403);
    assert.equal((await send(path, { actor: null })).status, 403);
    assert.equal((await send(path)).status, 404); // No art in this synthetic fixture.
  }
  const access = (await send('access')).data;
  assert.deepEqual(Object.keys(access).sort(), ['candidate', 'graph', 'publicationEligible', 'stage']);
  for (const path of ['upload', 'release', 'authorize', 'publish', 'db', '../example'])
    assert.notEqual((await send(path)).status, 200);
  assert.equal((await send('data?extra=1')).status, 400);
  assert.equal((await send('upload', { body: {} })).status, 405);
});
test('prototype approval is idempotent and cannot review an implemented target', async (t) => {
  const { send, approval, opts } = fixture(t);
  const event = await approval();
  assert.equal((await send('decision', { body: event })).data.disposition, 'recorded');
  assert.equal((await send('decision', { body: event })).data.disposition, 'replayed');
  const current = (await send('data')).data;
  assert.equal(current.states[0].status, 'approved');
  assert.equal(current.states[0].history.length, 1);
  assert.equal(current.publicationEligible, false);
  assert.doesNotMatch(JSON.stringify(current), /example-owner/);
  const page = (await send('page?route=%2Ffac%2F')).data;
  assert.deepEqual(page.counts, { pending: 1, provisional: 0, hold: 0 });
  assert.equal(page.publicationEligible, false);
  assert.equal(page.csrf, undefined);
  assert.deepEqual(opts.review.history(target.id, owner.actor), []);
  assert.equal((await send('page?route=/other/')).status, 404);
  assert.equal((await send('page?route=/fac/&route=/fac/')).status, 400);
  assert.equal((await send('decision', { body: { ...event, key: 'b'.repeat(32) } })).status, 409);
});
test('catalog binding is independent and malformed descriptors fail before registration', (t) => {
  const { opts, makeStore } = fixture(t);
  for (const input of [
    { graph: 'd'.repeat(64) },
    { candidate: 'other' },
    { stage: 'd'.repeat(64) },
    { items: [{ ...record, renderer: 'html' }] },
    { items: [{ ...record, html: 'not permitted' }] },
    { items: [record, record] },
    { items: [{ ...record, revision: 2 }] },
  ]) {
    assert.throws(() => createWorkspace({ ...opts, catalog: { ...catalog, ...input } }, makeStore));
  }
  assert.throws(() => createWorkspace({ ...opts, art: Buffer.from('unreviewed') }, makeStore));
  assert.throws(() => createWorkspace({ ...opts, census: { ...census, targets: [] } }, makeStore));
});
test('owner revalidation, CSRF, shape and bounds guard every write', async (t) => {
  const { send, approval } = fixture(t);
  const body = await approval();
  for (const patch of [
    { again: null },
    { again: viewer },
    { actor: viewer },
    { again: { ...owner, csrf: 'z'.repeat(43) } },
    { again: { ...owner, actor: { id: 'other-owner', role: 'owner' } } },
    { headers: { origin: 'https://example.invalid' } },
    { headers: { 'x-workspace-csrf': 'y'.repeat(43) } },
  ])
    assert.equal((await send('decision', { body, ...patch })).status, 403);
  for (const patch of [
    { action: 'publish' },
    { action: 'reviewed' },
    { note: 'Unsent text' },
    { action: 'changes', note: '' },
    { note: 'a'.repeat(9000) },
    { unexpected: 'flag' },
  ])
    assert.equal((await send('decision', { body: { ...body, ...patch } })).status, 400);
  assert.equal((await send('decision', { body, headers: { 'content-type': 'text/plain' } })).status, 400);
  assert.equal((await send('data')).data.states[0].version, 0);
});
test('native review status and late blocker remain visible with no change to prototype state', async (t) => {
  const { send, opts } = fixture(t);
  const event = {
    candidate: expected.candidate,
    graph: expected.graph,
    target: target.id,
    digest: target.digest,
    action: 'reviewed',
    note: '',
    version: 0,
    key: 'a'.repeat(24),
  };
  assert.equal(opts.review.submit(event, owner.actor).status, 200);
  const check = async () => (await send('page?route=/fac/')).data.rows[0].bucket;
  assert.equal(await check(), 'provisional');
  assert.equal(
    opts.review.submit({ ...event, key: 'b'.repeat(24), action: 'changes', note: 'Inspect phase' }, owner.actor).status,
    409,
  );
  assert.equal(await check(), 'hold');
  assert.equal((await send('data')).data.states[0].status, 'pending');
});

test('workspace renderers use safe DOM construction and fixed art routes', () => {
  const script = readFileSync(new URL('../workspace/ui.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(script, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/);
  assert.match(script, /createElement/);
  assert.match(script, /textContent/);
  assert.match(script, /\/_workspace\/art\/logo\.svg/);
  assert.doesNotMatch(script, /images\.logo/);
});
