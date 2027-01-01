// Identity verification for the independently controlled publication gate.
// This has no publish operation and accepts no key or identity from a candidate.
// The operator must supply fresh JWKS from GitHub's pinned HTTPS issuer and an
// independently observed exact, approved publisher job. A valid OIDC token
// proves job identity only; it is not evidence that the owner approved a release.
import { createPublicKey, verify } from 'node:crypto';

const issuer = 'https://token.actions.githubusercontent.com';
const repository = 'tudorgrigoriu90/valvia';
const repositoryId = '1443394608';
const workflowRef = repository + '/.github/workflows/publish-frozen.yml@refs/heads/main';
const audience = 'valvia-frozen-publisher';
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const numeric = (value) => Number.isSafeInteger(value) && value > 0;
const sha = (value) => typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);

function decodePart(part) {
  need(typeof part === 'string' && /^[a-zA-Z0-9_-]+$/.test(part), 'malformed publisher identity');
  const bytes = Buffer.from(part, 'base64url');
  need(bytes.toString('base64url') === part, 'noncanonical publisher identity');
  return bytes;
}

function parseIdentity(jwt, jwks) {
  need(typeof jwt === 'string' && jwt.length <= 32768, 'malformed publisher identity');
  const parts = jwt.split('.');
  need(parts.length === 3, 'malformed publisher identity');
  const header = JSON.parse(decodePart(parts[0]).toString('utf8'));
  const claims = JSON.parse(decodePart(parts[1]).toString('utf8'));
  need(
    header?.alg === 'RS256' &&
      typeof header.kid === 'string' &&
      header.kid.length > 0 &&
      !header.jku &&
      !header.x5u &&
      !header.jwk &&
      !header.crit,
    'unexpected publisher identity algorithm or key source',
  );
  const keys = jwks?.keys?.filter((key) => key.kid === header.kid) ?? [];
  need(
    keys.length === 1 &&
      keys[0].kty === 'RSA' &&
      (!keys[0].alg || keys[0].alg === 'RS256') &&
      (!keys[0].use || keys[0].use === 'sig'),
    'trusted issuer key not uniquely found',
  );
  const key = createPublicKey({ key: keys[0], format: 'jwk' });
  need(
    key.asymmetricKeyDetails?.modulusLength >= 2048 &&
      verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), key, decodePart(parts[2])),
    'invalid publisher identity signature',
  );
  return claims;
}

function validTime(claims, now) {
  const { iat, nbf, exp } = claims;
  const seconds = Math.floor(now / 1000);
  need(
    [iat, nbf, exp].every(numeric) &&
      iat <= seconds + 15 &&
      nbf <= seconds &&
      exp > seconds &&
      exp > iat &&
      exp - iat <= 600 &&
      seconds - iat <= 300,
    'publisher identity expired, future or too old',
  );
}

export function verifyPublisherIdentity(jwt, jwks, policy, attempt, now = Date.now()) {
  // Subject format can be customized by GitHub; pin the actual verified form
  // in operator policy rather than guessing it or accepting a wildcard.
  need(
    policy?.repositoryId === Number(repositoryId) &&
      policy?.repositoryOwnerId === 279998062 &&
      numeric(policy.initiatorGithubId) &&
      numeric(policy.ownerGithubId) &&
      policy.initiatorGithubId !== policy.ownerGithubId &&
      typeof policy.subject === 'string' &&
      policy.subject.length > 0 &&
      !policy.subject.includes('*') &&
      attempt &&
      sha(attempt.revision) &&
      numeric(attempt.run) &&
      attempt.attempt === 1 &&
      numeric(attempt.checkRunId),
    'independent publisher identity policy missing',
  );
  const claims = parseIdentity(jwt, jwks);
  validTime(claims, now);
  const expected = {
    iss: issuer,
    aud: audience,
    sub: policy.subject,
    repository,
    repository_id: repositoryId,
    repository_owner_id: String(policy.repositoryOwnerId),
    sha: attempt.revision,
    ref: 'refs/heads/main',
    ref_type: 'branch',
    environment: 'github-pages',
    event_name: 'workflow_dispatch',
    workflow_ref: workflowRef,
    workflow_sha: attempt.revision,
    actor_id: String(policy.initiatorGithubId),
    run_id: String(attempt.run),
    run_attempt: String(attempt.attempt),
    check_run_id: String(attempt.checkRunId),
    runner_environment: 'github-hosted',
  };
  need(
    Object.entries(expected).every(([key, value]) => claims[key] === value),
    'publisher identity does not bind to the exact approved job',
  );
  need(!claims.job_workflow_ref && !claims.job_workflow_sha, 'unapproved reusable publisher workflow');
  need(
    typeof claims.jti === 'string' && claims.jti.length > 0 && claims.jti.length <= 256,
    'publisher token ID missing',
  );
  return {
    run: attempt.run,
    attempt: attempt.attempt,
    checkRunId: attempt.checkRunId,
    revision: attempt.revision,
    initiatorGithubId: policy.initiatorGithubId,
    tokenId: claims.jti,
    expiresAt: claims.exp * 1000,
    publicationEligible: false,
  };
}
