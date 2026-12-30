import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ReleaseRegistry, candidateKey, receiptDigest } from '../code/release-registry.mjs';
import { verifyReleaseObservations } from '../code/github-release-evidence.mjs';

const H = (c) => c.repeat(64),
  S = (c) => c.repeat(40);
const time = Date.UTC(2026, 0, 1, 1);
const owner = { id: 'synthetic-owner', role: 'owner' };
const candidate = {
  kind: 'sealed-final-candidate',
  repository: 'tudorgrigoriu90/valvia',
  release: 'synthetic-release',
  candidate: 'synthetic-final',
  lane: 'full',
  revision: S('a'),
  sourceTree: S('b'),
  base: S('c'),
  prHead: S('d'),
  stage: H('a'),
  production: H('b'),
  archiveSha256: H('c'),
  workflowDigest: H('d'),
  lockfile: H('e'),
  configuration: H('f'),
  scope: H('1'),
  lastGood: H('2'),
  run: 1234,
  attempt: 2,
  artifactId: 4321,
};
const policy = {
  repositoryId: 1443394608,
  workflowId: 9876,
  workflowDigest: candidate.workflowDigest,
  releaseWorkflowSeparatesDeployment: true,
};
function observation() {
  const job = (name, id, steps) => ({
    name,
    id,
    status: 'completed',
    conclusion: 'success',
    run_id: candidate.run,
    run_attempt: candidate.attempt,
    head_sha: candidate.revision,
    steps: steps.map((name) => ({ name, status: 'completed', conclusion: 'success' })),
  });
  const repo = { id: 1443394608, full_name: 'tudorgrigoriu90/valvia' };
  const run = {
    id: candidate.run,
    run_attempt: candidate.attempt,
    head_sha: candidate.revision,
    head_branch: 'main',
    event: 'push',
    repository: repo,
    head_repository: repo,
    status: 'completed',
    conclusion: 'success',
    workflow_id: 9876,
    path: '.github/workflows/ci.yml',
    run_started_at: new Date(time - 120000).toISOString(),
    updated_at: new Date(time - 1000).toISOString(),
  };
  return {
    main: candidate.revision,
    workflowDigest: candidate.workflowDigest,
    run,
    jobCount: 2,
    jobs: [
      job('Verify', 1, [
        'Install dependencies',
        'Format',
        'Lint',
        'Type check',
        'Unit tests with coverage',
        'Validate content',
        'Build',
        'Internal links (docs and built site)',
        'Install Playwright browser',
        'E2E tests',
        'Lighthouse budgets',
        'Upload site for GitHub Pages',
      ]),
      job('Verify Insights consent fixture', 2, [
        'Install dependencies',
        'Build synthetic consent fixture',
        'Install Playwright browser',
        'Test consent, wording, privacy and offline behaviour',
        'Lighthouse budgets with active consent',
      ]),
    ],
    artifactCount: 1,
    artifacts: [
      {
        id: candidate.artifactId,
        name: 'github-pages',
        expired: false,
        expires_at: new Date(time + 3600000).toISOString(),
        created_at: new Date(time - 2000).toISOString(),
        digest: 'sha256:' + candidate.archiveSha256,
        workflow_run: {
          id: candidate.run,
          head_sha: candidate.revision,
          repository_id: repo.id,
          head_repository_id: repo.id,
          head_branch: 'main',
        },
      },
    ],
    archiveSha256: candidate.archiveSha256,
    checkCount: 1,
    checkRuns: [
      {
        name: 'SonarCloud Code Analysis',
        app: { slug: 'sonarqubecloud', id: 12526 },
        id: 4,
        status: 'completed',
        conclusion: 'success',
        head_sha: candidate.revision,
      },
    ],
  };
}
function signedFixture() {
  const kinds = ['ci', 'scope', 'review', 'parity', 'protection', 'rollback', 'regression'];
  const keys = new Map(kinds.map((kind) => [kind, generateKeyPairSync('ed25519')]));
  const verifiers = kinds.map((kind) => ({
    id: 'synthetic-' + kind,
    kind,
    publicKey: keys.get(kind).publicKey.export({ type: 'spki', format: 'pem' }),
  }));
  const payloads = {
    ci: verifyReleaseObservations(candidate, observation(), policy, time),
    scope: {
      scope: candidate.scope,
      graph: H('3'),
      requiredCount: 2,
      independentScopeVerified: true,
      withdrawalsResolved: true,
    },
    review: {
      scope: candidate.scope,
      graph: H('3'),
      requiredCount: 2,
      snapshot: H('4'),
      ready: true,
      blockers: 0,
      provisional: false,
    },
    parity: {
      revision: candidate.revision,
      stage: candidate.stage,
      production: candidate.production,
      configuration: candidate.configuration,
      clinicalInputsEqual: true,
      renderedFactsEqual: true,
      artworkEqual: true,
      unclassifiedDifferences: 0,
      stagingIsolation: true,
      productionSmoke: true,
    },
    protection: {
      revision: candidate.revision,
      ownerId: owner.id,
      mainProtected: true,
      ownerEnvironmentGate: true,
      noRoutineBypass: true,
      separateFrozenArtifactDeployment: true,
      denialRehearsed: true,
      workflowDigest: candidate.workflowDigest,
    },
    rollback: {
      lastGood: candidate.lastGood,
      archiveVerified: true,
      rehearsalPassed: true,
      incidentFreezeVerified: true,
    },
    regression: {
      lane: 'full',
      evidenceDigest: H('5'),
      passed: [
        'focused-review',
        'affected-journeys',
        'responsive-and-keyboard',
        'cross-module-regression',
        'clinical-impact',
        'offline-update',
        'second-browser',
        'rollback-rehearsal',
      ],
    },
  };
  let n = 0;
  function signed(kind, payload = payloads[kind], changes = {}) {
    const receipt = {
      version: 1,
      kind,
      issuer: 'synthetic-' + kind,
      candidateKey: candidateKey(candidate),
      nonce: 'synthetic-event-' + ++n,
      issuedAt: time,
      expiresAt: time + 600000,
      payload: structuredClone(payload),
      ...changes,
    };
    return {
      receipt,
      signature: sign(null, Buffer.from(receiptDigest(receipt), 'hex'), keys.get(kind).privateKey).toString(
        'base64url',
      ),
    };
  }
  return { signed, kinds, verifiers, payloads };
}
test('exact trusted observations require final main push, complete required jobs and steps, exact downloaded artifact, Sonar and workflow policy', () => {
  assert.equal(verifyReleaseObservations(candidate, observation(), policy, time).publicationEligible, false);
  const tamper = [
    (x) => (x.run.event = 'pull_request'),
    (x) => (x.main = S('7')),
    (x) => (x.jobs[0].run_attempt = 1),
    (x) => (x.jobs[0].steps[0].conclusion = 'skipped'),
    (x) => x.jobs.push({ name: 'Deploy to GitHub Pages' }),
    (x) => (x.artifacts[0].expires_at = new Date(time).toISOString()),
    (x) => (x.archiveSha256 = H('9')),
    (x) => (x.checkRuns[0].app.slug = 'unknown'),
    (x) => (x.checkRuns[0].conclusion = 'failure'),
    (x) => (x.workflowDigest = H('8')),
    (x) => (x.run.head_repository.id = 100),
  ];
  for (const change of tamper) {
    const x = observation();
    change(x);
    assert.throws(() => verifyReleaseObservations(candidate, x, policy, time));
  }
  assert.throws(
    () =>
      verifyReleaseObservations(
        candidate,
        observation(),
        { ...policy, releaseWorkflowSeparatesDeployment: false },
        time,
      ),
    /policy/,
  );
});
test('independent verified receipts, exact review scope and session-derived owner confirmation; expiry and incident freeze', () => {
  const f = signedFixture();
  let now = time;
  const r = new ReleaseRegistry({ ownerId: owner.id, verifiers: f.verifiers, clock: () => now });
  assert.equal(r.freeze(candidate).ready, false);
  assert.throws(() => r.confirm(null, owner), /current/);
  const bad = f.signed('review', { ...f.payloads.review, provisional: true });
  assert.throws(() => r.accept(bad), /evidence/);
  const forged = f.signed('scope');
  forged.receipt.payload.requiredCount = 9;
  assert.throws(() => r.accept(forged), /untrusted/);
  for (const kind of f.kinds) r.accept(f.signed(kind));
  let current = r.status();
  assert.equal(current.ready, true);
  assert.equal(current.publicationEligible, false);
  assert.throws(() => r.confirm(current.snapshot, { id: 'viewer', role: 'viewer' }), /owner/);
  assert.equal(r.confirm(current.snapshot, owner).confirmCurrent, true);
  now += 5 * 60000 + 1;
  assert.equal(r.status().confirmCurrent, false);
  current = r.status();
  assert.equal(r.confirm(current.snapshot, owner).confirmCurrent, true);
  r.accept(f.signed('review'));
  assert.equal(r.status().confirmCurrent, false);
  assert.throws(() => r.confirm(current.snapshot, owner), /current/);
  r.reportConcern('serious-fixture', 'Synthetic concern', owner);
  assert.equal(r.status().blocked, true);
  assert.throws(() => r.confirm(r.status().snapshot, owner), /current/);
  r.close();
});
test('private persisted registry; missing, mismatched and expired evidence cannot be replaced by old receipt', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-release-registry-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const f = signedFixture();
  let now = time;
  const options = {
    filename: join(dir, 'fixture.sqlite'),
    verifiers: f.verifiers,
    ownerId: owner.id,
    clock: () => now,
  };
  let r = new ReleaseRegistry(options);
  r.freeze(candidate);
  for (const kind of f.kinds) r.accept(f.signed(kind));
  const once = f.signed('review');
  r.accept(once);
  assert.throws(() => r.accept(once), /replayed/);
  r.accept(f.signed('review', { ...f.payloads.review, requiredCount: 3 }));
  assert.deepEqual(r.status().missing, ['review-scope-mismatch']);
  r.close();
  r = new ReleaseRegistry(options);
  assert.equal(r.status().ready, false);
  r.accept(f.signed('review', f.payloads.review, { expiresAt: time + 1000 }));
  assert.equal(r.status().ready, true);
  now += 1001;
  assert.ok(r.status().missing.includes('review'));
  assert.equal(r.status().publicationEligible, false);
  r.close();
});

test('final simulated dispatch rechecks exact artifact, review snapshot and owner permission, then consumes it', () => {
  const f = signedFixture();
  const r = new ReleaseRegistry({ ownerId: owner.id, verifiers: f.verifiers, clock: () => time });
  r.freeze(candidate);
  for (const kind of f.kinds) r.accept(f.signed(kind));
  const snapshot = r.status().snapshot;
  r.confirm(snapshot, owner);
  const request = {
    snapshot,
    run: candidate.run,
    attempt: candidate.attempt,
    artifactId: candidate.artifactId,
    archiveSha256: candidate.archiveSha256,
    reviewSnapshot: f.payloads.review.snapshot,
  };
  assert.throws(() => r.rehearseDispatch({ ...request, attempt: 1 }), /changed/);
  assert.throws(() => r.rehearseDispatch({ ...request, reviewSnapshot: H('9') }), /changed/);
  assert.deepEqual(r.rehearseDispatch(request), {
    simulation: true,
    wouldDispatch: candidate.candidate,
    archiveSha256: candidate.archiveSha256,
    publicationEligible: false,
  });
  assert.equal(r.status().confirmCurrent, false);
  assert.throws(() => r.rehearseDispatch(request), /changed/);
  const next = r.status().snapshot;
  r.confirm(next, owner);
  r.reportConcern('late-synthetic', 'A serious synthetic concern arrived', owner);
  assert.throws(() => r.rehearseDispatch({ ...request, snapshot: next }), /changed/);
  r.close();
});

test('signed late failure remains a sticky block; later passing evidence cannot clear it', () => {
  const f = signedFixture();
  let now = time;
  const r = new ReleaseRegistry({ ownerId: owner.id, verifiers: f.verifiers, clock: () => now });
  r.freeze(candidate);
  for (const kind of f.kinds) r.accept(f.signed(kind));
  r.confirm(r.status().snapshot, owner);
  const oldNegative = f.signed('ci', { blocked: true, reasonCode: 'synthetic-failure' }, { expiresAt: time + 5 });
  now += 10;
  r.accept(oldNegative);
  assert.equal(r.status().blocked, true);
  assert.equal(r.status().confirmCurrent, false);
  r.accept(f.signed('ci'));
  assert.equal(r.status().ready, false);
  assert.throws(() => r.confirm(r.status().snapshot, owner), /current/);
  r.close();
});

test('protection checker refuses missing main protection, stale review bypass, wrong owner and non-main deployment policies', async () => {
  const { verifyProtectionObservations } = await import('../code/protection-evidence.mjs');
  const admin = {
    repositoryId: 1443394608,
    ownerGithubId: 351705628,
    ownerId: owner.id,
    workflowDigest: candidate.workflowDigest,
    separateFrozenArtifactDeployment: true,
  };
  const fixture = () => ({
    repository: { id: 1443394608 },
    pages: { build_type: 'workflow' },
    branch: { name: 'main', protected: true, commit: { sha: candidate.revision } },
    branchProtection: {
      required_status_checks: {
        strict: true,
        checks: [
          { context: 'Verify', app_id: 15368 },
          { context: 'Verify Insights consent fixture', app_id: 15368 },
          { context: 'SonarCloud Code Analysis', app_id: 12526 },
        ],
      },
      required_pull_request_reviews: {
        dismiss_stale_reviews: true,
        require_last_push_approval: true,
        required_approving_review_count: 1,
        bypass_pull_request_allowances: { users: [], teams: [], apps: [] },
      },
      enforce_admins: { enabled: true },
      allow_force_pushes: { enabled: false },
      allow_deletions: { enabled: false },
    },
    pagesEnvironment: {
      name: 'github-pages',
      can_admins_bypass: false,
      protection_rules: [
        {
          type: 'required_reviewers',
          prevent_self_review: true,
          reviewers: [{ type: 'User', reviewer: { id: 351705628 } }],
        },
      ],
      deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
    },
    branchPolicies: [{ type: 'branch', name: 'main' }],
    workflowDigest: candidate.workflowDigest,
    denialRehearsed: true,
  });
  assert.equal(verifyProtectionObservations(candidate, fixture(), admin).ownerEnvironmentGate, true);
  for (const change of [
    (x) => (x.branch.protected = false),
    (x) => (x.branchProtection.required_status_checks.checks[0].app_id = -1),
    (x) => (x.branchProtection.required_pull_request_reviews.dismiss_stale_reviews = false),
    (x) => x.branchProtection.required_pull_request_reviews.bypass_pull_request_allowances.users.push({ id: 9 }),
    (x) => (x.pagesEnvironment.can_admins_bypass = true),
    (x) => x.pagesEnvironment.protection_rules[0].reviewers.push({ type: 'User', reviewer: { id: 2 } }),
    (x) => (x.pagesEnvironment.protection_rules[0].prevent_self_review = false),
    (x) => x.branchPolicies.push({ type: 'tag', name: '*' }),
    (x) => (x.denialRehearsed = false),
  ]) {
    const x = fixture();
    change(x);
    assert.throws(() => verifyProtectionObservations(candidate, x, admin));
  }
});
