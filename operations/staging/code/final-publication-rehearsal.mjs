// Combines the independent evidence and exact owner confirmation at the
// last decision boundary. This function consumes ONLY a simulated dispatch;
// it cannot upload a file, produce a deployment grant or call Pages.
// Real installation must independently re-read these observations under a
// release window and hold the final commit-to-publish lock.
import { verifyReleaseObservations } from './github-release-evidence.mjs';
import { verifyProtectionObservations } from './protection-evidence.mjs';
import { verifyApprovedTransport } from './transport-evidence.mjs';
import { verifyPublisherIdentity } from './publisher-identity.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};

export function rehearseFinalPublication({
  registry,
  request,
  observations,
  policies,
  jwt,
  trustedJwks,
  now = Date.now(),
}) {
  const state = registry.status();
  need(
    state.ready && state.confirmCurrent && state.snapshot === request.snapshot,
    'current owner confirmation required',
  );
  const candidate = state.candidate;
  need(
    policies.protection.ownerGithubId === policies.transport.ownerGithubId &&
      policies.identity.ownerGithubId === policies.transport.ownerGithubId &&
      policies.identity.initiatorGithubId === policies.transport.initiatorGithubId &&
      policies.protection.publisherWorkflowDigest === policies.transport.workflowDigest,
    'independent policies disagree',
  );
  const source = verifyReleaseObservations(candidate, observations.source, policies.source, now);
  const protection = verifyProtectionObservations(candidate, observations.protection, policies.protection);
  const transport = verifyApprovedTransport(candidate, source, observations.transport, policies.transport, now);
  need(protection.publisherWorkflowDigest === transport.publisherWorkflowDigest, 'publisher policy changed');
  const identity = verifyPublisherIdentity(
    jwt,
    trustedJwks,
    policies.identity,
    {
      revision: candidate.revision,
      run: transport.publisherRun,
      attempt: transport.publisherAttempt,
      checkRunId: transport.publisherJobId,
    },
    now,
  );
  // Compare exact freshly observed artifact identities to the still-current
  // signed transport receipt in the private registry; the registry atomically
  // consumes that run and confirmation, and refuses a replay.
  const { ownerEnvironmentApproved, ...transportProof } = transport;
  need(ownerEnvironmentApproved === true, 'owner environment approval missing');
  return registry.rehearseDispatch({
    snapshot: request.snapshot,
    run: source.run,
    attempt: source.attempt,
    artifactId: source.artifactId,
    archiveSha256: source.archiveSha256,
    reviewSnapshot: request.reviewSnapshot,
    transport: { ...transport, publisherJobId: identity.checkRunId },
    freshEvidence: { ci: source, protection, transport: transportProof, review: observations.review },
  });
}
