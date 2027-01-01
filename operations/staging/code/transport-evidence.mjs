// Shape validation of independently obtained, read-only transport evidence.
// This planned publisher workflow does not exist on main. No GitHub network,
// signer, runner credential, OAuth identity or actual publish capability here.
const repo = 'tudorgrigoriu90/valvia';
const repoId = 1443394608;
const hex = (x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const positive = (x) => Number.isSafeInteger(x) && x > 0;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const successful = (x) => x?.status === 'completed' && x.conclusion === 'success';

function verifyRun(candidate, observations, policy) {
  const run = observations.run;
  need(
    observations.main === candidate.revision &&
      run?.head_sha === candidate.revision &&
      run.head_branch === 'main' &&
      run.repository?.id === repoId &&
      run.repository?.full_name === repo &&
      run.head_repository?.id === repoId &&
      run.event === 'workflow_dispatch' &&
      run.workflow_id === policy.workflowId &&
      run.path === policy.path &&
      positive(run.id) &&
      run.id !== candidate.run &&
      run.run_attempt === 1 &&
      run.actor?.id === policy.initiatorGithubId &&
      run.triggering_actor?.id === policy.initiatorGithubId &&
      run.status === 'in_progress' &&
      run.conclusion === null &&
      observations.publisherWorkflowDigest === policy.workflowDigest,
    'not the exact independently initiated waiting publisher run',
  );
  return run;
}
function verifyJobs(observations, run, afterOwner) {
  const jobs = observations.jobs;
  need(
    Array.isArray(jobs) && observations.jobCount === jobs.length && jobs.length === 2,
    'missing or extra publisher jobs',
  );
  for (const job of jobs)
    need(
      positive(job.id) && job.head_sha === run.head_sha && job.run_id === run.id && job.run_attempt === run.run_attempt,
      'publisher job attempt differs',
    );
  const prepare = jobs.find((x) => x.name === 'Prepare sealed transport');
  const publish = jobs.find((x) => x.name === 'Publish approved frozen artifact');
  const expectedStatuses = afterOwner ? ['in_progress'] : ['queued', 'waiting', 'pending'];
  need(
    successful(prepare) && expectedStatuses.includes(publish?.status) && publish.conclusion === null,
    'transport preparation incomplete or publication already started',
  );
  const completed = prepare.steps;
  need(
    Array.isArray(completed) && new Set(completed.map((x) => x.name)).size === completed.length,
    'ambiguous preparation steps',
  );
  for (const name of [
    'Obtain exact source archive',
    'Verify frozen tar and public tree',
    'Upload verified transport artifact',
  ])
    need(
      completed.some((step) => step.name === name && successful(step)),
      'missing preparation step: ' + name,
    );
  return publish.id;
}
function verifyArtifact(observations, run, now) {
  need(
    Array.isArray(observations.artifacts) && observations.artifactCount === observations.artifacts.length,
    'incomplete transport artifact list',
  );
  const name = `valvia-pages-${run.id}-${run.run_attempt}`;
  const matches = observations.artifacts.filter((a) => a.name === name);
  need(matches.length === 1, 'ambiguous or missing transport artifact');
  const a = matches[0];
  need(
    positive(a.id) &&
      a.expired === false &&
      a.workflow_run?.id === run.id &&
      a.workflow_run?.head_sha === run.head_sha &&
      a.workflow_run?.repository_id === repoId &&
      a.workflow_run?.head_repository_id === repoId &&
      a.workflow_run?.head_branch === 'main',
    'transport artifact is from a wrong revision or run',
  );
  const expires = Date.parse(a.expires_at),
    created = Date.parse(a.created_at),
    started = Date.parse(run.run_started_at);
  need(
    Number.isFinite(expires) && expires > now && Number.isFinite(created) && created >= started && created <= now,
    'transport expired or from an old attempt',
  );
  return { a, expires };
}
function verifyExactBytes(candidate, observations, artifact) {
  const { source, transfer } = observations.byteProof ?? {};
  need(
    source &&
      transfer &&
      observations.byteProof.simulation === true &&
      observations.byteProof.publicationEligible === false &&
      source.publicationEligible === false &&
      transfer.publicationEligible === false &&
      source.archiveSha256 === candidate.archiveSha256 &&
      hex(transfer.archiveSha256) &&
      artifact.digest === 'sha256:' + transfer.archiveSha256 &&
      source.digest === candidate.production &&
      transfer.digest === candidate.production &&
      hex(source.tarSha256) &&
      source.tarSha256 === transfer.tarSha256 &&
      positive(source.files) &&
      source.files === transfer.files &&
      positive(source.bytes) &&
      source.bytes === transfer.bytes,
    'transport byte proof differs from sealed source or observed transport artifact',
  );
  return { tarSha256: source.tarSha256, transportArchiveSha256: transfer.archiveSha256 };
}
function verifyTransport(candidate, sourceProof, observations, policy, now, afterOwner) {
  need(
    policy?.repositoryId === repoId &&
      positive(policy.workflowId) &&
      policy.path === '.github/workflows/publish-frozen.yml' &&
      hex(policy.workflowDigest) &&
      policy.workflowDigest !== candidate.workflowDigest &&
      positive(policy.initiatorGithubId) &&
      positive(policy.ownerGithubId) &&
      policy.ownerGithubId !== policy.initiatorGithubId,
    'independent transport policy missing',
  );
  need(
    sourceProof?.run === candidate.run &&
      sourceProof.attempt === candidate.attempt &&
      sourceProof.revision === candidate.revision &&
      sourceProof.artifactId === candidate.artifactId &&
      sourceProof.archiveSha256 === candidate.archiveSha256 &&
      sourceProof.workflowDigest === candidate.workflowDigest &&
      positive(sourceProof.expiresAt) &&
      sourceProof.expiresAt > now &&
      sourceProof.publicationEligible === false,
    'source seal expires or differs',
  );
  const run = verifyRun(candidate, observations, policy);
  const publisherJobId = verifyJobs(observations, run, afterOwner);
  const { a, expires } = verifyArtifact(observations, run, now);
  need(a.id !== candidate.artifactId, 'transport must have its independently observed identity');
  const bytes = verifyExactBytes(candidate, observations, a);
  need(
    sourceProof.tarSha256 === bytes.tarSha256 && sourceProof.publicTreeDigest === candidate.production,
    'transport tar does not match independently observed CI seal',
  );
  return {
    repositoryId: repoId,
    revision: candidate.revision,
    sourceRun: candidate.run,
    sourceAttempt: candidate.attempt,
    sourceArtifactId: candidate.artifactId,
    sourceArchiveSha256: candidate.archiveSha256,
    production: candidate.production,
    publisherRun: run.id,
    publisherAttempt: run.run_attempt,
    publisherJobId,
    publisherWorkflowDigest: policy.workflowDigest,
    transportArtifactId: a.id,
    ...bytes,
    sourceExpiresAt: sourceProof.expiresAt,
    expiresAt: expires,
    exactTarVerified: true,
    publicationEligible: false,
  };
}

export function verifyTransportObservations(candidate, sourceProof, observations, policy, now = Date.now()) {
  return verifyTransport(candidate, sourceProof, observations, policy, now, false);
}

// Final live observations after the native environment approval. The review
// history endpoint is run-scoped, not attempt-scoped; only the first publisher
// attempt is eligible, and any ambiguous/rejected review stops the release.
export function verifyApprovedTransport(candidate, sourceProof, observations, policy, now = Date.now()) {
  const proof = verifyTransport(candidate, sourceProof, observations, policy, now, true);
  const approvals = observations.approvals;
  need(
    positive(policy.environmentId) &&
      Array.isArray(approvals) &&
      approvals.length === 1 &&
      approvals[0].state === 'approved' &&
      approvals[0].user?.id === policy.ownerGithubId &&
      Array.isArray(approvals[0].environments) &&
      approvals[0].environments.length === 1 &&
      approvals[0].environments[0].name === 'github-pages' &&
      approvals[0].environments[0].id === policy.environmentId,
    'exact owner environment approval not independently observed',
  );
  return { ...proof, ownerEnvironmentApproved: true, publicationEligible: false };
}
