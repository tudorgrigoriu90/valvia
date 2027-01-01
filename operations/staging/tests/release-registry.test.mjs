import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { ReleaseRegistry, candidateKey, receiptDigest } from '../code/release-registry.mjs';
import { verifyReleaseObservations } from '../code/github-release-evidence.mjs';
import { verifyTransportObservations, verifyApprovedTransport } from '../code/transport-evidence.mjs';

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
    jobCount: 3,
    jobs: [
      job('Verify', 1, [
        'Install dependencies',
        'Format',
        'Lint',
        'Type check',
        'Unit tests with coverage',
        'Validate content',
        'Build',
        'Verify public build isolation',
        'Internal links (docs and built site)',
        'Install Playwright browser',
        'E2E tests',
        'Lighthouse budgets',
        'Reverify exact public build',
        'Seal exact public tar',
        'Upload site for GitHub Pages',
      ]),
      job('Verify Insights consent fixture', 2, [
        'Install dependencies',
        'Build synthetic consent fixture',
        'Verify isolated synthetic fixture build',
        'Install Playwright browser',
        'Test consent, wording, privacy and offline behaviour',
        'Lighthouse budgets with active consent',
        'Reverify synthetic fixture build',
      ]),
      job('staging-verification', 3, [
        'Verify the exact CI revision',
        'Install existing test dependencies',
        'Install isolated preview dependencies',
        'Audit production preview dependencies',
        'Execute the offline staging and authentication tests',
        'Validate frozen artifact archive boundary',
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
    publicArtifact: {
      archiveSha256: candidate.archiveSha256,
      digest: candidate.production,
      tarSha256: H('8'),
      publicationEligible: false,
      files: 1,
      bytes: 100,
    },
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
const transportPolicy = {
  repositoryId: 1443394608,
  workflowId: 9877,
  path: '.github/workflows/publish-frozen.yml',
  workflowDigest: H('7'),
  initiatorGithubId: 111,
  ownerGithubId: 222,
  environmentId: 333,
};
function transportObservation() {
  const repo = { id: 1443394608, full_name: 'tudorgrigoriu90/valvia' };
  const run = {
    id: 9001,
    run_attempt: 1,
    head_sha: candidate.revision,
    head_branch: 'main',
    repository: repo,
    head_repository: repo,
    event: 'workflow_dispatch',
    workflow_id: 9877,
    path: transportPolicy.path,
    actor: { id: 111 },
    triggering_actor: { id: 111 },
    status: 'in_progress',
    conclusion: null,
    run_started_at: new Date(time - 120000).toISOString(),
  };
  const job = (name, id, status, conclusion, steps = []) => ({
    name,
    id,
    status,
    conclusion,
    head_sha: run.head_sha,
    run_id: run.id,
    run_attempt: run.run_attempt,
    steps: steps.map((name) => ({ name, status: 'completed', conclusion: 'success' })),
  });
  const result = {
    format: 'valvia.tree.v1',
    files: 1,
    bytes: 100,
    digest: candidate.production,
    tarSha256: H('8'),
    publicationEligible: false,
  };
  return {
    main: candidate.revision,
    publisherWorkflowDigest: transportPolicy.workflowDigest,
    run,
    jobCount: 2,
    jobs: [
      job('Prepare sealed transport', 1, 'completed', 'success', [
        'Obtain exact source archive',
        'Verify frozen tar and public tree',
        'Upload verified transport artifact',
      ]),
      job('Publish approved frozen artifact', 2, 'waiting', null),
    ],
    artifactCount: 1,
    artifacts: [
      {
        id: 9002,
        name: 'valvia-pages-9001-1',
        expired: false,
        expires_at: new Date(time + 3600000).toISOString(),
        created_at: new Date(time - 1000).toISOString(),
        digest: 'sha256:' + H('6'),
        workflow_run: {
          id: run.id,
          head_sha: run.head_sha,
          repository_id: repo.id,
          head_repository_id: repo.id,
          head_branch: 'main',
        },
      },
    ],
    byteProof: {
      simulation: true,
      publicationEligible: false,
      source: { ...result, archiveSha256: candidate.archiveSha256 },
      transfer: { ...result, archiveSha256: H('6') },
    },
  };
}
function signedFixture() {
  const kinds = ['ci', 'scope', 'review', 'parity', 'protection', 'rollback', 'regression', 'transport'];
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
      publisherWorkflowDigest: H('7'),
    },
    transport: verifyTransportObservations(
      candidate,
      verifyReleaseObservations(candidate, observation(), policy, time),
      transportObservation(),
      transportPolicy,
      time,
    ),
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
    (x) => (x.jobs[2].conclusion = 'skipped'),
    (x) => (x.jobs[2].head_sha = S('e')),
    (x) => (x.publicArtifact.tarSha256 = 'missing'),
    (x) => (x.publicArtifact.digest = H('9')),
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
test('a later attempt of historical main CI cannot authorize a frozen candidate', () => {
  const legacy = observation();
  // Invented historical run metadata; no actual old GitHub run is dispatched.
  legacy.run.head_sha = S('0');
  legacy.run.run_attempt = 3;
  legacy.workflowDigest = H('0');
  legacy.jobs.push({ name: 'Deploy to GitHub Pages', status: 'waiting' });
  assert.throws(() => verifyReleaseObservations(candidate, legacy, policy, time), /exact successful final main run/);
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
    transport: f.payloads.transport,
  };
  assert.throws(() => r.rehearseDispatch({ ...request, attempt: 1 }), /changed/);
  assert.throws(() => r.rehearseDispatch({ ...request, reviewSnapshot: H('9') }), /changed/);
  assert.throws(
    () => r.rehearseDispatch({ ...request, transport: { ...request.transport, transportArtifactId: 1 } }),
    /changed/,
  );
  assert.throws(
    () => r.rehearseDispatch({ ...request, transport: { ...request.transport, tarSha256: H('0') } }),
    /changed/,
  );
  assert.deepEqual(r.rehearseDispatch(request), {
    simulation: true,
    wouldDispatch: candidate.candidate,
    archiveSha256: candidate.archiveSha256,
    transportArtifactId: f.payloads.transport.transportArtifactId,
    transportArchiveSha256: f.payloads.transport.transportArchiveSha256,
    publicationEligible: false,
  });
  assert.equal(r.status().confirmCurrent, false);
  assert.ok(r.status().missing.includes('publisher-run-consumed'));
  assert.throws(() => r.confirm(r.status().snapshot, owner), /current/);
  assert.throws(() => r.rehearseDispatch(request), /changed/);
  const newTransport = { ...f.payloads.transport, publisherRun: 9006, publisherJobId: 9007, transportArtifactId: 9008 };
  r.accept(f.signed('transport', newTransport));
  const next = r.status().snapshot;
  r.confirm(next, owner);
  r.reportConcern('late-synthetic', 'A serious synthetic concern arrived', owner);
  assert.throws(() => r.rehearseDispatch({ ...request, snapshot: next, transport: newTransport }), /changed/);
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
    publisherWorkflowDigest: H('7'),
    protectionMode: 'classic',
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
          { context: 'staging-verification', app_id: 15368 },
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
      required_conversation_resolution: { enabled: true },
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
    publisherWorkflowDigest: H('7'),
    denialRehearsed: true,
  });
  assert.equal(verifyProtectionObservations(candidate, fixture(), admin).ownerEnvironmentGate, true);
  const rulesetAdmin = { ...admin, protectionMode: 'ruleset', rulesetId: 31028704 };
  const rules = [
    { type: 'deletion' },
    { type: 'non_fast_forward' },
    {
      type: 'pull_request',
      parameters: {
        dismiss_stale_reviews_on_push: true,
        require_last_push_approval: true,
        required_review_thread_resolution: true,
        required_approving_review_count: 1,
      },
    },
    {
      type: 'required_status_checks',
      parameters: {
        strict_required_status_checks_policy: true,
        do_not_enforce_on_create: false,
        required_status_checks: [
          { context: 'Verify', integration_id: 15368 },
          { context: 'Verify Insights consent fixture', integration_id: 15368 },
          { context: 'staging-verification', integration_id: 15368 },
          { context: 'SonarCloud Code Analysis', integration_id: 12526 },
        ],
      },
    },
  ];
  const rulesetFixture = () => ({
    ...fixture(),
    branchProtection: undefined,
    ruleset: {
      id: 31028704,
      target: 'branch',
      source_type: 'Repository',
      source: candidate.repository,
      enforcement: 'active',
      bypass_actors: [],
      conditions: { ref_name: { include: ['refs/heads/main'], exclude: [] } },
      rules: structuredClone(rules),
    },
    effectiveRuleCount: rules.length,
    effectiveBranchRules: rules.map((r) => ({
      ...structuredClone(r),
      ruleset_id: 31028704,
      ruleset_source_type: 'Repository',
      ruleset_source: candidate.repository,
    })),
  });
  assert.equal(verifyProtectionObservations(candidate, rulesetFixture(), rulesetAdmin).mainProtected, true);
  for (const change of [
    (x) => (x.ruleset.enforcement = 'disabled'),
    (x) => delete x.ruleset.bypass_actors,
    (x) => x.ruleset.bypass_actors.push({ actor_id: 1, actor_type: 'RepositoryRole' }),
    (x) => x.ruleset.conditions.ref_name.exclude.push('refs/heads/main'),
    (x) => (x.ruleset.rules[3].parameters.strict_required_status_checks_policy = false),
    (x) => x.ruleset.rules[3].parameters.required_status_checks.splice(2, 1),
    (x) => (x.effectiveBranchRules[2].ruleset_id = 123),
    (x) => x.effectiveBranchRules.splice(0, 1),
  ]) {
    const x = rulesetFixture();
    change(x);
    assert.throws(() => verifyProtectionObservations(candidate, x, rulesetAdmin));
  }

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
    (x) => (x.publisherWorkflowDigest = H('9')),
  ]) {
    const x = fixture();
    change(x);
    assert.throws(() => verifyProtectionObservations(candidate, x, admin));
  }
});

test('transport receipt requires exact source run, transfer id, tar and independent protected publisher identity', () => {
  const f = signedFixture();
  const r = new ReleaseRegistry({ ownerId: owner.id, verifiers: f.verifiers, clock: () => time });
  r.freeze(candidate);
  for (const kind of f.kinds.filter((k) => k !== 'transport')) r.accept(f.signed(kind));
  assert.deepEqual(r.status().missing, ['transport']);
  for (const payload of [
    { ...f.payloads.transport, sourceArtifactId: 1 },
    { ...f.payloads.transport, sourceArchiveSha256: H('0') },
    { ...f.payloads.transport, publisherRun: candidate.run },
    { ...f.payloads.transport, publisherAttempt: 2 },
    { ...f.payloads.transport, transportArtifactId: candidate.artifactId },
    { ...f.payloads.transport, exactTarVerified: false },
    { ...f.payloads.transport, publicationEligible: true },
  ])
    assert.throws(() => r.accept(f.signed('transport', payload)), /evidence/);
  r.accept(f.signed('transport', { ...f.payloads.transport, publisherWorkflowDigest: H('0') }));
  assert.deepEqual(r.status().missing, ['transport-protection-mismatch']);
  r.accept(f.signed('transport'));
  assert.equal(r.status().ready, true);
  const prior = r.status().snapshot;
  r.confirm(prior, owner);
  r.accept(
    f.signed('transport', {
      ...f.payloads.transport,
      publisherRun: 9003,
      publisherJobId: 9004,
      transportArtifactId: 9005,
    }),
  );
  assert.equal(r.status().confirmCurrent, false);
  assert.notEqual(r.status().snapshot, prior);
  r.close();
});

test('durable release rotation carries unresolved and late signed incidents, rejects stale positives and requires independently reviewed full successor', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-release-train-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const f = signedFixture(),
    engineer = { id: 'synthetic-engineer', role: 'engineer' },
    reviewer = { id: 'synthetic-reviewer', role: 'reviewer' };
  const options = {
    filename: join(dir, 'train.sqlite'),
    ownerId: owner.id,
    verifiers: f.verifiers,
    clock: () => time,
    engineerIds: [engineer.id],
    reviewerIds: [reviewer.id],
  };
  let r = new ReleaseRegistry(options);
  r.freeze(candidate);
  for (const kind of f.kinds) r.accept(f.signed(kind));
  r.confirm(r.status().snapshot, owner);
  r.reportConcern('clinical-fixture', 'Synthetic serious finding', owner);
  const next = {
    ...candidate,
    candidate: 'synthetic-successor',
    revision: S('e'),
    sourceTree: S('f'),
    production: H('9'),
    stage: H('0'),
    run: 5678,
    artifactId: 8765,
  };
  assert.throws(() => r.rotate({ ...next, lane: 'copy' }, engineer), /full lane/);
  assert.throws(() => r.rotate(next, owner), /engineer/);
  assert.equal(r.rotate(next, engineer).blocked, true);
  assert.equal(r.status().confirmCurrent, false);
  assert.throws(() => r.accept(f.signed('ci')), /superseded positive/);
  const late = f.signed('ci', { blocked: true, reasonCode: 'late-failure' });
  const untrusted = structuredClone(late);
  untrusted.receipt.payload.reasonCode = 'forged';
  assert.throws(() => r.accept(untrusted), /untrusted/);
  assert.throws(
    () => r.accept(f.signed('ci', { blocked: true, reasonCode: 'unknown' }, { candidateKey: H('0') })),
    /unknown evidence candidate/,
  );
  r.accept(late);
  r.close();
  r = new ReleaseRegistry(options);
  const incident = 'owner:clinical-fixture',
    lateId = 'signed:' + late.receipt.nonce;
  assert.deepEqual(r.status().blockers, [incident, lateId]);
  const key = candidateKey(next);
  const change = { incident, proposal: 'fix-one', candidateKey: key, evidence: H('a') };
  assert.throws(() => r.proposeRemediation(change, owner), /engineer/);
  r.proposeRemediation(change, engineer);
  r.proposeRemediation({ ...change, proposal: 'fix-newer' }, engineer);
  assert.throws(() => r.verifyRemediation({ ...change, evidence: H('b') }, reviewer), /current independent/);
  change.proposal = 'fix-newer';
  assert.throws(() => r.verifyRemediation({ ...change, evidence: H('b') }, engineer), /reviewer/);
  assert.throws(() => r.verifyRemediation(change, reviewer), /independent/);
  r.verifyRemediation({ ...change, evidence: H('b') }, reviewer);
  assert.deepEqual(r.status().blockers, [lateId]);
  const proposal = { incident: lateId, proposal: 'fix-two', candidateKey: key, evidence: H('c') };
  r.proposeRemediation(proposal, engineer);
  r.verifyRemediation({ ...proposal, evidence: H('d') }, reviewer);
  assert.equal(r.status().blocked, false);
  // Resolving incidents alone cannot synthesize any fresh evidence or authority.
  assert.equal(r.status().ready, false);
  const remap = {
    ci: {
      ...f.payloads.ci,
      revision: next.revision,
      run: next.run,
      artifactId: next.artifactId,
      publicTreeDigest: next.production,
      tarSha256: H('a'),
    },
    parity: { ...f.payloads.parity, revision: next.revision, stage: next.stage, production: next.production },
    protection: { ...f.payloads.protection, revision: next.revision },
    transport: {
      ...f.payloads.transport,
      revision: next.revision,
      sourceRun: next.run,
      sourceArtifactId: next.artifactId,
      production: next.production,
      tarSha256: H('a'),
    },
  };
  for (const kind of f.kinds) r.accept(f.signed(kind, remap[kind] ?? f.payloads[kind], { candidateKey: key }));
  assert.equal(r.status().ready, true);
  r.confirm(r.status().snapshot, owner);
  const another = f.signed('ci', { blocked: true, reasonCode: 'another-late-failure' });
  r.accept(another);
  assert.equal(r.status().confirmCurrent, false);
  assert.equal(r.status().blocked, true);
  assert.throws(() => r.accept(another), /replayed/);
  assert.throws(() => r.rotate(candidate, engineer));
  r.reportConcern('old-tab-fixture', 'late synthetic owner concern', owner, candidateKey(candidate));
  assert.ok(r.status().blockers.includes('owner:old-tab-fixture'));
  r.close();
});

test('independently observed publisher transport refuses old or wrong runs, incomplete jobs, untrusted initiator, stale bytes and duplicate names', () => {
  const source = verifyReleaseObservations(candidate, observation(), policy, time);
  const valid = verifyTransportObservations(candidate, source, transportObservation(), transportPolicy, time);
  assert.equal(valid.publicationEligible, false);
  assert.equal(valid.transportArtifactId, 9002);
  const approved = () => {
    const x = transportObservation();
    x.jobs[1].status = 'in_progress';
    x.approvals = [{ state: 'approved', user: { id: 222 }, environments: [{ id: 333, name: 'github-pages' }] }];
    return x;
  };
  const final = verifyApprovedTransport(candidate, source, approved(), transportPolicy, time);
  assert.equal(final.ownerEnvironmentApproved, true);
  assert.equal(final.publisherJobId, valid.publisherJobId);
  assert.equal(final.publicationEligible, false);
  for (const change of [
    (x) => x.approvals.pop(),
    (x) => (x.approvals[0].user.id = 111),
    (x) => (x.approvals[0].environments[0].id = 334),
    (x) => (x.approvals[0].state = 'rejected'),
    (x) => x.approvals.push(structuredClone(x.approvals[0])),
    (x) => (x.jobs[1].status = 'waiting'),
    (x) => (x.run.run_attempt = 2),
  ]) {
    const x = approved();
    change(x);
    assert.throws(() => verifyApprovedTransport(candidate, source, x, transportPolicy, time));
  }

  for (const change of [
    (x) => (x.run.event = 'pull_request'),
    (x) => (x.run.actor.id = 222),
    (x) => (x.run.triggering_actor.id = 222),
    (x) => (x.run.run_attempt = 2),
    (x) => (x.run.head_sha = S('0')),
    (x) => (x.publisherWorkflowDigest = H('0')),
    (x) => (x.jobs[0].run_attempt = 2),
    (x) => (x.jobs[1].status = 'in_progress'),
    (x) => (x.jobs[0].steps[0].conclusion = 'skipped'),
    (x) => (x.jobCount = 3),
    (x) => {
      x.artifacts.push({ ...x.artifacts[0], id: 777 });
      x.artifactCount = 2;
    },
    (x) => (x.artifacts[0].name = 'github-pages'),
    (x) => (x.artifacts[0].expires_at = new Date(time).toISOString()),
    (x) => (x.byteProof.transfer.tarSha256 = H('0')),
    (x) => (x.byteProof.transfer.digest = H('0')),
    (x) => (x.byteProof.transfer.archiveSha256 = H('0')),
    (x) => (x.byteProof.source.archiveSha256 = H('0')),
  ]) {
    const x = transportObservation();
    change(x);
    assert.throws(() => verifyTransportObservations(candidate, source, x, transportPolicy, time));
  }
  assert.throws(
    () =>
      verifyTransportObservations(
        candidate,
        { ...source, expiresAt: time },
        transportObservation(),
        transportPolicy,
        time,
      ),
    /expires/,
  );
});

test('older or partial private registry schema cannot silently erase incident history', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'valvia-legacy-registry-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const filename = join(dir, 'legacy.sqlite'),
    db = new DatabaseSync(filename);
  chmodSync(filename, 0o600);
  db.exec('CREATE TABLE candidate(singleton INTEGER PRIMARY KEY); PRAGMA user_version=1;');
  db.close();
  assert.throws(() => new ReleaseRegistry({ filename, ownerId: owner.id }), /explicit reconciliation/);
});

test('final OIDC and owner approved transport rehearsal consumes the exact new run permanently', async (t) => {
  const { rehearseFinalPublication } = await import('../code/final-publication-rehearsal.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'valvia-gate-fixture-'));
  chmodSync(dir, 0o700);
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const f = signedFixture();
  const options = {
    filename: join(dir, 'registry.sqlite'),
    ownerId: owner.id,
    verifiers: f.verifiers,
    clock: () => time,
  };
  let registry = new ReleaseRegistry(options);
  registry.freeze(candidate);
  for (const kind of f.kinds) registry.accept(f.signed(kind));
  registry.confirm(registry.status().snapshot, owner);
  const request = { snapshot: registry.status().snapshot, reviewSnapshot: f.payloads.review.snapshot };
  const observations = {
    source: observation(),
    review: f.payloads.review,
    protection: {
      repository: { id: 1443394608 },
      pages: { build_type: 'workflow' },
      branch: { name: 'main', protected: true, commit: { sha: candidate.revision } },
      branchProtection: {
        required_status_checks: {
          strict: true,
          checks: [
            { context: 'Verify', app_id: 15368 },
            { context: 'Verify Insights consent fixture', app_id: 15368 },
            { context: 'staging-verification', app_id: 15368 },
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
        required_conversation_resolution: { enabled: true },
      },
      pagesEnvironment: {
        name: 'github-pages',
        can_admins_bypass: false,
        protection_rules: [
          {
            type: 'required_reviewers',
            prevent_self_review: true,
            reviewers: [{ type: 'User', reviewer: { id: transportPolicy.ownerGithubId } }],
          },
        ],
        deployment_branch_policy: { protected_branches: false, custom_branch_policies: true },
      },
      branchPolicies: [{ type: 'branch', name: 'main' }],
      workflowDigest: candidate.workflowDigest,
      publisherWorkflowDigest: transportPolicy.workflowDigest,
      denialRehearsed: true,
    },
    transport: transportObservation(),
  };
  observations.transport.jobs[1].status = 'in_progress';
  observations.transport.approvals = [
    {
      state: 'approved',
      user: { id: transportPolicy.ownerGithubId },
      environments: [{ id: transportPolicy.environmentId, name: 'github-pages' }],
    },
  ];
  const policies = {
    source: policy,
    transport: transportPolicy,
    protection: {
      repositoryId: 1443394608,
      ownerGithubId: transportPolicy.ownerGithubId,
      ownerId: owner.id,
      workflowDigest: candidate.workflowDigest,
      publisherWorkflowDigest: transportPolicy.workflowDigest,
      protectionMode: 'classic',
      separateFrozenArtifactDeployment: true,
    },
    identity: {
      repositoryId: 1443394608,
      repositoryOwnerId: 279998062,
      initiatorGithubId: transportPolicy.initiatorGithubId,
      ownerGithubId: transportPolicy.ownerGithubId,
      subject: 'synthetic-exact-publisher',
    },
  };
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const trustedJwks = { keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'fixture-key', alg: 'RS256' }] };
  const encode = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
  const claims = {
    iss: 'https://token.actions.githubusercontent.com',
    aud: 'valvia-frozen-publisher',
    sub: policies.identity.subject,
    repository: candidate.repository,
    repository_id: '1443394608',
    repository_owner_id: '279998062',
    sha: candidate.revision,
    ref: 'refs/heads/main',
    ref_type: 'branch',
    environment: 'github-pages',
    event_name: 'workflow_dispatch',
    workflow_ref: candidate.repository + '/.github/workflows/publish-frozen.yml@refs/heads/main',
    workflow_sha: candidate.revision,
    actor_id: String(transportPolicy.initiatorGithubId),
    run_id: String(f.payloads.transport.publisherRun),
    run_attempt: '1',
    check_run_id: String(f.payloads.transport.publisherJobId),
    runner_environment: 'github-hosted',
    jti: 'fictional-final-token',
    iat: time / 1000 - 1,
    nbf: time / 1000 - 1,
    exp: time / 1000 + 120,
  };
  const wire = encode({ alg: 'RS256', kid: 'fixture-key' }) + '.' + encode(claims);
  const jwt = wire + '.' + sign('RSA-SHA256', Buffer.from(wire), privateKey).toString('base64url');
  const input = { registry, request, observations, policies, jwt, trustedJwks, now: time };
  const wrongOwner = structuredClone(observations);
  wrongOwner.transport.approvals[0].user.id = transportPolicy.initiatorGithubId;
  assert.throws(() => rehearseFinalPublication({ ...input, observations: wrongOwner }), /owner environment approval/);
  const wrongArtifact = structuredClone(observations);
  wrongArtifact.transport.artifacts[0].id = 9999;
  assert.throws(() => rehearseFinalPublication({ ...input, observations: wrongArtifact }), /changed/);
  const changedPassingCheck = structuredClone(observations);
  changedPassingCheck.source.checkRuns[0].id = 9999;
  assert.throws(
    () => rehearseFinalPublication({ ...input, observations: changedPassingCheck }),
    /fresh independently observed evidence/,
  );
  const wrongReview = structuredClone(observations);
  wrongReview.review.snapshot = H('0');
  assert.throws(
    () => rehearseFinalPublication({ ...input, observations: wrongReview }),
    /fresh independently observed evidence differs from owner snapshot: review/,
  );
  assert.equal(registry.status().confirmCurrent, true);

  const { PublicationCoordinatorRehearsal } = await import('../code/coordinator-rehearsal.mjs');
  let requestedArchives = 0;
  let freshReview = observations.review;
  let denial = true;
  let gate;
  let clock = time;
  const adapters = {
    registry,
    policies,
    clock: () => clock,
    readIssuerJwks: async () => trustedJwks,
    inspectArchives: async (context) => {
      requestedArchives++;
      assert.equal(context.candidate.artifactId, candidate.artifactId);
      assert.equal(context.transport.transportArtifactId, f.payloads.transport.transportArtifactId);
      if (gate) await gate;
      return structuredClone(observations.transport.byteProof);
    },
    observer: {
      observeSource: async (c, byteProof) => {
        assert.deepEqual(c, candidate);
        assert.deepEqual(byteProof, observations.transport.byteProof.source);
        return {
          ...structuredClone(observations.source),
          publicArtifact: byteProof,
          archiveSha256: byteProof.archiveSha256,
        };
      },
      observeProtection: async () => structuredClone(observations.protection),
      observeTransport: async (c, run, attempt, bytes) => {
        assert.deepEqual(c, candidate);
        assert.equal(run, f.payloads.transport.publisherRun);
        assert.equal(attempt, f.payloads.transport.publisherAttempt);
        assert.deepEqual(bytes, observations.transport.byteProof);
        return structuredClone(observations.transport);
      },
    },
    observeReview: async () => structuredClone(freshReview),
    observeDenial: async () => denial,
  };
  const coordinator = new PublicationCoordinatorRehearsal(adapters);
  const wireRequest = { snapshot: request.snapshot, jwt };
  await assert.rejects(coordinator.rehearse({ ...wireRequest, artifactId: 9999 }), /only exact/);
  await assert.rejects(coordinator.rehearse({ ...wireRequest, observations }), /only exact/);
  await assert.rejects(coordinator.rehearse({ ...wireRequest, jwt: jwt.slice(0, -1) + '!' }), /malformed/);
  assert.equal(requestedArchives, 0);
  freshReview = { ...observations.review, snapshot: H('0'), ready: false, blockers: 1 };
  await assert.rejects(coordinator.rehearse(wireRequest), /fresh independently observed evidence/);
  freshReview = observations.review;
  denial = false;
  await assert.rejects(coordinator.rehearse(wireRequest), /denied-deployment/);
  denial = true;
  assert.equal(registry.status().confirmCurrent, true);

  let releaseGate;
  gate = new Promise((resolve) => {
    releaseGate = resolve;
  });
  const first = coordinator.rehearse(wireRequest);
  await assert.rejects(coordinator.rehearse(wireRequest), /already in progress/);
  releaseGate();
  const simulated = await first;
  assert.equal(simulated.publicationEligible, false);
  assert.equal(simulated.simulation, true);
  await assert.rejects(coordinator.rehearse(wireRequest), /confirmation/);
  assert.ok(registry.status().missing.includes('publisher-run-consumed'));
  registry.close();
  registry = new ReleaseRegistry(options);
  assert.ok(registry.status().missing.includes('publisher-run-consumed'));
  assert.throws(() => rehearseFinalPublication({ ...input, registry }), /confirmation/);
  registry.close();

  registry = new ReleaseRegistry({ ...options, filename: join(dir, 'late.sqlite') });
  registry.freeze(candidate);
  for (const kind of f.kinds) registry.accept(f.signed(kind));
  registry.confirm(registry.status().snapshot, owner);
  const lateRequest = { snapshot: registry.status().snapshot, jwt };
  const slow = new PublicationCoordinatorRehearsal({
    ...adapters,
    registry,
    observeReview: async () => {
      clock = time + 120001;
      return observations.review;
    },
  });
  await assert.rejects(slow.rehearse(lateRequest), /observation window expired/);
  clock = time;
  assert.equal(registry.status().confirmCurrent, true);
  const changed = new PublicationCoordinatorRehearsal({
    ...adapters,
    registry,
    observeReview: async () => {
      registry.reportConcern('late-concern', 'synthetic concern during observations', owner);
      return observations.review;
    },
  });
  await assert.rejects(changed.rehearse(lateRequest), /confirmation/);
  assert.equal(registry.status().blocked, true);
  registry.close();
});
