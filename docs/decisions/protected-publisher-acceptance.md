# Protected publisher: independent coordinator rehearsal and activation checklist

**Draft, no publication authority.** The current public site and private staging
remain untouched. The release registry is separate from the live provisional
clinical review ledger; no clinical decisions are inferred or transferred here.

## Smallest safe operating arrangement

1. A read-only operator independently prepares an immutable final candidate from
   an exact protected main CI artifact, verifies the ZIP, single tar, canonical
   public tree, review scope, stage parity, regression and rollback evidence.
   Store signed receipts and trusted verifier public keys in a private registry
   outside repository and candidate code. No patient information or secrets in
   source, reports, workflow logs or artifacts.
2. A separately authorized initiator (not the clinical owner) dispatches the
   exact reviewed workflow on main. The prepare job has only `contents: read`
   and `actions: read`; it downloads the exact source run/artifact ID, verifies
   the frozen tar, uploads that same tar once with the unique run/attempt name
   `valvia-pages-<run>-<attempt>` and stops. It can neither deploy nor approve.
3. An independent operator downloads the new transport by exact ID and verifies
   both archives and identical tar bytes, observes both job IDs and the waiting
   publisher, then signs transport/protection evidence. Present the exact frozen
   identity and review snapshot to the owner. Native GitHub environment approval
   is additional to the private exact-candidate confirmation, never a substitute.
4. After the owner confirms the current private snapshot, the owner approves
   the first exact GitHub Pages environment request from that independent run.
   The approved job requests the pinned custom-audience OIDC identity and
   presents only that token and the current owner snapshot to the independent
   coordinator. No client-supplied artifact path, identity, claims, review
   evidence, clock, verifier key, receipt or policy is accepted.
5. The coordinator must see the current native review state (not merely the
   old signed receipt), independently re-read repository and approval settings,
   exact source and transport bytes and current active job. Under the coordinated
   release window and an actual commit-to-publish lock, verify and consume the
   current one-use confirmation; prohibit any second deployment or retry of
   this publisher attempt. The only approved artifact is the exact observed
   transport tar. A real deploy call is deliberately absent from this draft.

`PublicationCoordinatorRehearsal` exercises the orchestration in isolation. It
selects the run/receipts from the private registry, verifies signed job identity
before artifact inspection, accepts only the snapshot and JWT, re-observes the
review payload last, then atomically compares all four fresh evidence payloads
and consumes the simulated run. It refuses overlapping requests, missing or
untrusted evidence, expired observation windows and late concerns. The result
is always `simulation: true`, `publicationEligible: false`. Adapters are trusted
operator configuration, not HTTP inputs; an actual deployment requires their
independent installation, bounded reads, authenticated transport, real owner
session integration and an external commit-to-publish lock. A timeout or lost
response is not permission to retry a real Pages operation. An active release
window must prevent competing main changes and late-review writes from racing
an actual dispatch; no such platform lock exists in this source-only draft.

## Exact repository administrator preflight (read-only until coordinated)

Repository: `tudorgrigoriu90/valvia`. Existing production is independent of
staging and must remain unchanged throughout the rehearsal. Administrator
access belongs to the repository owner, not a write-only collaborator. January 1
20:49 UTC read-only observation: main remained at the known-good revision with
the rule Active and all four required checks effective. The rehearsal and Pages
environments both had main-only policy, Ovi as sole reviewer, self-review and
administrator bypass disabled; no waiting runs. The connected collaborator
had push permission but not admin; the administrator-only workflow permission
flag and complete main-rule bypass list were not observable.
These observations are not proof of future protection; repeat immediately
before cutover.

- **Settings → Rules → Rulesets → main** (`31028704`): inspect the saved rule;
  retain Active enforcement and confirm exact
  `refs/heads/main`, no exclusions, empty bypass list, restrict deletions,
  block force pushes, require a pull request, at least one independent approval,
  dismiss stale approvals, last-push approval and conversation resolution.
  Require branches to be up to date; required checks must be `Verify`,
  `Verify Insights consent fixture`, `staging-verification` from GitHub Actions
  app ID 15368 and `SonarCloud Code Analysis` (app ID 12526). No bypass on create.
  Capture an admin-authorized settings observation including the bypass list
  and effective-rule list; the public view may omit the bypass list.
- **Settings → Environments → github-pages**: retain sole required reviewer
  Ovi (`ovidiu40k`, 351705628); prevent self-review; disable administrator bypass;
  custom deployment branches restricted to exact main. Record the numeric
  environment ID (observed January 1: `26060272076`). Check no existing deployment/review is waiting from the
  legacy workflow and never approve a legacy request. Confirm Pages source is
  GitHub Actions; do not change DNS, Pages source or existing live deployment.
- **Settings → Actions → General → Workflow permissions**: inspect whether
  GitHub Actions can create and approve pull requests. The reviewed watcher
  and audit workflows require creation, never auto-approval. Only enable this
  setting at the coordinated cutover with a separately verified first bot PR.
  If the repository setting is not available or does not allow creation, stop
  the automation writer rather than write main directly. GitHub's documented
  workflow-token PR behavior requires a human with write access to explicitly
  approve a workflow-created PR's CI run. That approval starts tests only; it
  is neither PR approval nor a deployment approval. Do not introduce a broader
  personal token or app merely to bypass this check.
- Verify exact independent initiator identity, Ovi reviewer identity, actual
  issuer subject format, numeric workflow/environment IDs and immutable source
  workflow digests. Never set an OIDC wildcard or log the token. On GitHub-hosted
  runner, the token must identify the exact expected check-run ID, workflow,
  run/attempt and main SHA. A write-only GitHub token cannot retrieve a complete
  administrator protection view. Install a separately authorized read-only
  verifier or obtain verified admin evidence; it must not gain branch write,
  deployment or bypass authority.

## Platform rehearsal before any actual production publishing

A workflow-dispatch file must exist on the default branch before it can be
manually run. Do **not** dispatch a real publisher or create a placeholder that
could publish. The inert `operations/staging/examples/protected-environment-rehearsal.yml`
provides the exact first synthetic environment-gate template. The consolidated
cutover draft installs its identical parsed job as a manual-only workflow. First review a
harmless no-deploy workflow (no `pages: write`,
no Pages API/action, no site artifact, no secrets), through a coordinated
consolidated PR based on current main, with the old auto-deploy removed.
It must have a separate, administrator-created private-release rehearsal
*environment* (not a new website), exact branch restriction, Ovi required,
no self-approval and no administrator bypass. The template intentionally has no token permission. After its denial/approval
exercise, separately prepare the harmless OIDC identity-only rehearsal using
only the rehearsal audience/environment and separate policy;
never reuse rehearsal evidence as a production approval. A collaborator can
review/accept the rehearsal run only within the configured owner role; the
independent initiator cannot be the owner who approves. Test denied attempts
first, then an explicitly authorized synthetic approval. No real sensitive
records, tokens, credentials or protected production site are involved.

With the active main rule verified, have an independent maintainer review
and test the consolidated final cutover PR against current main, verify all
four required checks can be observed at the exact revision and disable legacy
writer behavior in the rehearsed changes. Verify no queued legacy Pages run
can be approved; Ovi must not approve it. Historical CI reruns can still use
the original main SHA/ref even after cutover: refuse old workflow revisions,
run attempts, jobs and artifact identities. Never test via a real legacy rerun. Coordinate the protected merge with
Tudor or a verified administrator, never use a direct main push or force merge.
Before merging confirm no bypass and the effective rule on main. Verify the
actual final-main CI run after merge and its archived bytes, then rehearse the safe bot PR
with an explicitly agreed synthetic no-content change. Observe workflow-start
approval, CI, branch-only writes and no automatic deployment. Close the
synthetic PR without merging unless separately requested. A failed gate stops
cutover, preserves live static site and retains all staging histories.

**Actual production activation still needs explicit separate approval** for
independent verifier installation, pinned keys, actual owner authentication,
exact workflow trust and the final lock, then an exact approved real candidate.
A green rehearsal cannot publish, cannot approve clinical content, and cannot
change branch protection. Restrict signing authorities and deploy permission
independently; any changes to workflow bytes or trust require review, never
self-certification. Do not merge this rehearsal until the coordinated plan is
accepted.

Official GitHub references:

- [Workflows triggered by automation](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/trigger-a-workflow)
- [Repository Actions settings](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository)
- [Deployment environments](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments)
- [OIDC claims](https://docs.github.com/en/actions/reference/security/oidc)
- [Workflow events](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
