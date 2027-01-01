import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyPublisherIdentity } from '../code/publisher-identity.mjs';

const now = Date.UTC(2027, 0, 1, 0);
const sec = now / 1000;
const repo = 'tudorgrigoriu90/valvia';
const attempt = { revision: 'a'.repeat(40), run: 55, attempt: 1, checkRunId: 99 };
const policy = {
  repositoryId: 1443394608,
  repositoryOwnerId: 279998062,
  initiatorGithubId: 111,
  ownerGithubId: 222,
  subject: 'synthetic-exact-subject',
};
const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'fixture-key', alg: 'RS256', use: 'sig' }] };
const claims = {
  iss: 'https://token.actions.githubusercontent.com',
  aud: 'valvia-frozen-publisher',
  sub: policy.subject,
  repository: repo,
  repository_id: '1443394608',
  repository_owner_id: '279998062',
  sha: attempt.revision,
  ref: 'refs/heads/main',
  ref_type: 'branch',
  environment: 'github-pages',
  event_name: 'workflow_dispatch',
  workflow_ref: repo + '/.github/workflows/publish-frozen.yml@refs/heads/main',
  workflow_sha: attempt.revision,
  actor_id: '111',
  run_id: '55',
  run_attempt: '1',
  check_run_id: '99',
  runner_environment: 'github-hosted',
  jti: 'fictional-token-id',
  iat: sec - 1,
  nbf: sec - 1,
  exp: sec + 120,
};
const wire = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
function token(data = claims, header = { alg: 'RS256', kid: 'fixture-key' }) {
  const encoded = wire(header) + '.' + wire(data);
  return encoded + '.' + sign('RSA-SHA256', Buffer.from(encoded), privateKey).toString('base64url');
}
test('exact signed identity proves only the waiting publisher job, never permission to publish', () => {
  const actual = verifyPublisherIdentity(token(), jwks, policy, attempt, now);
  assert.equal(actual.checkRunId, 99);
  assert.equal(actual.publicationEligible, false);
});
test('refuses incorrect or stale authentic identities', () => {
  for (const change of [
    { iss: 'https://example.invalid' },
    { aud: 'other' },
    { sub: 'other' },
    { repository_id: '1' },
    { repository_owner_id: '1' },
    { actor_id: '222' },
    { ref: 'refs/heads/other' },
    { ref_type: 'tag' },
    { environment: 'other' },
    { event_name: 'push' },
    { workflow_ref: repo + '/.github/workflows/ci.yml@refs/heads/main' },
    { workflow_sha: 'b'.repeat(40) },
    { sha: 'b'.repeat(40) },
    { run_id: '56' },
    { run_attempt: '2' },
    { check_run_id: '98' },
    { runner_environment: 'self-hosted' },
    { job_workflow_ref: 'other/repo/.github/workflows/publish.yml' },
    { exp: sec },
    { nbf: sec + 1 },
    { iat: sec - 301, exp: sec + 120 },
    { jti: '' },
  ])
    assert.throws(() => verifyPublisherIdentity(token({ ...claims, ...change }), jwks, policy, attempt, now));
});
test('refuses untrusted keys, self-initiator policy and altered signature', () => {
  assert.throws(() => verifyPublisherIdentity(token(), { keys: [] }, policy, attempt, now));
  assert.throws(() => verifyPublisherIdentity(token(), jwks, { ...policy, ownerGithubId: 111 }, attempt, now));
  assert.throws(() => verifyPublisherIdentity(token(), jwks, { ...policy, subject: '*' }, attempt, now));
  assert.throws(() =>
    verifyPublisherIdentity(
      token(claims, { alg: 'RS256', kid: 'fixture-key', jku: 'https://example.invalid' }),
      jwks,
      policy,
      attempt,
      now,
    ),
  );
  const parts = token().split('.');
  parts[1] = wire({ ...claims, jti: 'tampered' });
  assert.throws(() => verifyPublisherIdentity(parts.join('.'), jwks, policy, attempt, now));
});

test('issuer key reader pins public HTTPS endpoint and refuses invalid or oversized key responses', async () => {
  const { readGithubIssuerJwks } = await import('../code/github-issuer-jwks.mjs');
  const good = async (url, options) => {
    assert.equal(url, 'https://token.actions.githubusercontent.com/.well-known/jwks');
    assert.equal(options.method, 'GET');
    assert.equal(options.redirect, 'error');
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(options.headers['Cache-Control'], 'no-cache');
    return new Response(JSON.stringify(jwks), { status: 200 });
  };
  const keys = await readGithubIssuerJwks(good);
  assert.equal(verifyPublisherIdentity(token(), keys, policy, attempt, now).publicationEligible, false);
  for (const response of [
    new Response('', { status: 403 }),
    new Response('x', { status: 200, headers: { 'content-length': '999999' } }),
    new Response('x'.repeat(131073), { status: 200 }),
    new Response(JSON.stringify({ keys: [] }), { status: 200 }),
    new Response(JSON.stringify({ keys: [...jwks.keys, ...jwks.keys] }), { status: 200 }),
  ]) {
    await assert.rejects(readGithubIssuerJwks(async () => response));
  }
});
