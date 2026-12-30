// Evaluation of directly observed GitHub protection configuration. The
// collector must be an independently trusted administrator; supplied JSON
// is not authority, and this file cannot change any repository setting.
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const requiredChecks = [
  ['Verify', 15368],
  ['Verify Insights consent fixture', 15368],
  ['SonarCloud Code Analysis', 12526],
];
const emptyBypass = (value) =>
  value && ['users', 'teams', 'apps'].every((k) => Array.isArray(value[k]) && value[k].length === 0);

function protection(branch, p, source) {
  need(
    branch.name === 'main' && branch.protected === true && branch.commit?.sha === source,
    'main is not protected at exact final source',
  );
  const checks = p?.required_status_checks;
  need(
    checks?.strict === true &&
      Array.isArray(checks.checks) &&
      requiredChecks.every(([context, app_id]) =>
        checks.checks.some((c) => c.context === context && c.app_id === app_id),
      ),
    'missing strict required checks with pinned check providers',
  );
  const pr = p.required_pull_request_reviews;
  need(
    pr?.dismiss_stale_reviews === true &&
      pr.require_last_push_approval === true &&
      Number.isInteger(pr.required_approving_review_count) &&
      pr.required_approving_review_count >= 1 &&
      emptyBypass(pr.bypass_pull_request_allowances),
    'PR reviews can be bypassed or remain stale',
  );
  need(
    p.enforce_admins?.enabled === true &&
      p.allow_force_pushes?.enabled === false &&
      p.allow_deletions?.enabled === false,
    'branch protection permits administrator or destructive bypass',
  );
}

function environment(env, branchPolicies, ownerGithubId) {
  need(env?.name === 'github-pages' && env.can_admins_bypass === false, 'Pages owner gate permits bypass');
  const rules = env.protection_rules;
  need(Array.isArray(rules), 'environment protection rules missing');
  const reviewers = rules.filter((r) => r.type === 'required_reviewers');
  need(
    reviewers.length === 1 &&
      Array.isArray(reviewers[0].reviewers) &&
      reviewers[0].reviewers.length === 1 &&
      reviewers[0].reviewers[0].type === 'User' &&
      reviewers[0].reviewers[0].reviewer?.id === ownerGithubId,
    'environment reviewer not exactly authorized owner',
  );
  need(reviewers[0].prevent_self_review === true, 'deployment must be independently initiated');
  const policy = env.deployment_branch_policy;
  need(
    policy?.protected_branches === false &&
      policy.custom_branch_policies === true &&
      Array.isArray(branchPolicies) &&
      branchPolicies.length === 1 &&
      branchPolicies[0].type === 'branch' &&
      branchPolicies[0].name === 'main',
    'environment is not restricted to exact main branch',
  );
}

export function verifyProtectionObservations(candidate, observations, policy) {
  need(
    policy?.repositoryId === 1443394608 &&
      Number.isSafeInteger(policy.ownerGithubId) &&
      policy.ownerGithubId > 0 &&
      typeof policy.ownerId === 'string' &&
      policy.ownerId.length > 0 &&
      policy.workflowDigest === candidate.workflowDigest &&
      /^[a-f0-9]{64}$/.test(policy.publisherWorkflowDigest ?? '') &&
      policy.publisherWorkflowDigest !== policy.workflowDigest &&
      policy.separateFrozenArtifactDeployment === true,
    'independent administrator policy missing',
  );
  need(
    observations.repository?.id === policy.repositoryId && observations.pages?.build_type === 'workflow',
    'wrong repository or Pages source',
  );
  protection(observations.branch, observations.branchProtection, candidate.revision);
  environment(observations.pagesEnvironment, observations.branchPolicies, policy.ownerGithubId);
  need(
    observations.workflowDigest === policy.workflowDigest &&
      observations.publisherWorkflowDigest === policy.publisherWorkflowDigest &&
      observations.denialRehearsed === true,
    'approved workflow and denied-deployment rehearsal required',
  );
  return {
    revision: candidate.revision,
    ownerId: policy.ownerId,
    mainProtected: true,
    ownerEnvironmentGate: true,
    noRoutineBypass: true,
    separateFrozenArtifactDeployment: true,
    denialRehearsed: true,
    workflowDigest: candidate.workflowDigest,
    publisherWorkflowDigest: policy.publisherWorkflowDigest,
  };
}
