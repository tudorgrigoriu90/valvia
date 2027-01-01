// Validation of read-only observations obtained by a *trusted* release operator.
// This is not a GitHub client, publisher, or proof that arbitrary JSON came
// from GitHub. A separate signed receipt and independently pinned workflow
// and branch/environment policy are required before owner review.
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const verifySteps = [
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
];
const insightsSteps = [
  'Install dependencies',
  'Build synthetic consent fixture',
  'Verify isolated synthetic fixture build',
  'Install Playwright browser',
  'Test consent, wording, privacy and offline behaviour',
  'Lighthouse budgets with active consent',
  'Reverify synthetic fixture build',
];
const stagingSteps = [
  'Verify the exact CI revision',
  'Install existing test dependencies',
  'Install isolated preview dependencies',
  'Audit production preview dependencies',
  'Execute the offline staging and authentication tests',
  'Validate frozen artifact archive boundary',
];
const repository = 'tudorgrigoriu90/valvia';
const repoId = 1443394608;
const hex = (x, length) => typeof x === 'string' && x.length === length && /^[a-f0-9]+$/.test(x);
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const successful = (x) => x?.status === 'completed' && x.conclusion === 'success';

function exactRun(candidate, observations, policy) {
  const { run, main } = observations;
  need(
    main === candidate.revision &&
      run?.head_sha === candidate.revision &&
      run.head_branch === 'main' &&
      run.event === 'push' &&
      run.repository?.id === repoId &&
      run.repository?.full_name === repository &&
      run.head_repository?.id === repoId &&
      successful(run) &&
      run.id === candidate.run &&
      run.run_attempt === candidate.attempt &&
      run.workflow_id === policy.workflowId &&
      run.path === '.github/workflows/ci.yml',
    'not the exact successful final main run',
  );
  need(
    hex(candidate.workflowDigest, 64) &&
      candidate.workflowDigest === policy.workflowDigest &&
      observations.workflowDigest === policy.workflowDigest,
    'workflow not independently pinned',
  );
  need(positive(run.run_attempt) && positive(run.id), 'invalid run identity');
}
function exactJob(jobs, name, candidate, steps) {
  const matching = jobs.filter((j) => j.name === name);
  need(matching.length === 1, 'missing or duplicated job');
  const j = matching[0];
  need(
    successful(j) &&
      positive(j.id) &&
      j.run_id === candidate.run &&
      j.run_attempt === candidate.attempt &&
      j.head_sha === candidate.revision,
    'job is stale or did not succeed',
  );
  need(Array.isArray(j.steps) && new Set(j.steps.map((s) => s.name)).size === j.steps.length, 'ambiguous job steps');
  for (const step of steps)
    need(
      j.steps.some((s) => s.name === step && successful(s)),
      'required step failed, missing or skipped: ' + step,
    );
  return j.id;
}
function exactArtifact(candidate, observations, now) {
  const { artifacts, archiveSha256, run } = observations;
  need(Array.isArray(artifacts) && observations.artifactCount === artifacts.length, 'incomplete artifact list');
  const named = artifacts.filter((a) => a.name === 'github-pages');
  need(named.length === 1, 'missing or ambiguous frozen Pages artifact');
  const a = named[0];
  need(
    a.id === candidate.artifactId &&
      positive(a.id) &&
      a.expired === false &&
      a.workflow_run?.id === candidate.run &&
      a.workflow_run?.head_sha === candidate.revision &&
      a.workflow_run?.repository_id === repoId &&
      a.workflow_run?.head_repository_id === repoId &&
      a.workflow_run?.head_branch === 'main' &&
      a.digest === 'sha256:' + candidate.archiveSha256 &&
      archiveSha256 === candidate.archiveSha256 &&
      hex(archiveSha256, 64),
    'artifact not bound to exact final run and downloaded archive',
  );
  const expires = Date.parse(a.expires_at);
  const created = Date.parse(a.created_at);
  const started = Date.parse(run.run_started_at);
  const finished = Date.parse(run.updated_at);
  need(
    Number.isFinite(expires) &&
      expires > now &&
      Number.isFinite(created) &&
      created >= started &&
      created <= finished &&
      started <= finished &&
      finished <= now,
    'expired artifact or wrong attempt time',
  );
  return expires;
}
function exactSonar(candidate, observations) {
  const checks = observations.checkRuns;
  need(Array.isArray(checks) && observations.checkCount === checks.length, 'incomplete commit checks');
  const result = checks.filter(
    (c) => c.name === 'SonarCloud Code Analysis' && c.app?.slug === 'sonarqubecloud' && c.app.id === 12526,
  );
  need(result.length === 1, 'missing or ambiguous trusted SonarCloud check');
  const check = result[0];
  need(
    successful(check) && check.head_sha === candidate.revision && positive(check.id),
    'SonarCloud did not pass on this exact revision',
  );
  return check.id;
}
export function verifyReleaseObservations(candidate, observations, policy, now = Date.now()) {
  need(
    policy?.repositoryId === repoId &&
      positive(policy?.workflowId) &&
      policy?.releaseWorkflowSeparatesDeployment === true,
    'trusted sealed-build workflow policy missing',
  );
  exactRun(candidate, observations, policy);
  const jobs = observations.jobs;
  need(
    Array.isArray(jobs) && observations.jobCount === jobs.length && jobs.length === 3,
    'incomplete job list or automatic deployment job still present',
  );
  const verifyId = exactJob(jobs, 'Verify', candidate, verifySteps);
  const insightsId = exactJob(jobs, 'Verify Insights consent fixture', candidate, insightsSteps);
  const stagingId = exactJob(jobs, 'staging-verification', candidate, stagingSteps);
  const expiresAt = exactArtifact(candidate, observations, now);
  const sonarId = exactSonar(candidate, observations);
  const bytes = observations.publicArtifact;
  need(
    bytes?.publicationEligible === false &&
      bytes.archiveSha256 === candidate.archiveSha256 &&
      bytes.digest === candidate.production &&
      hex(bytes.tarSha256, 64) &&
      positive(bytes.files) &&
      positive(bytes.bytes),
    'independently inspected frozen public tar missing',
  );
  return {
    revision: candidate.revision,
    run: candidate.run,
    attempt: candidate.attempt,
    artifactId: candidate.artifactId,
    archiveSha256: candidate.archiveSha256,
    workflowDigest: candidate.workflowDigest,
    verifyId,
    insightsId,
    stagingId,
    sonarId,
    publicTreeDigest: bytes.digest,
    tarSha256: bytes.tarSha256,
    expiresAt,
    publicationEligible: false,
  };
}
