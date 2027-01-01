# Frozen publication transport and administrator cutover

**Design/rehearsal only.** This does not install a publisher, modify Pages, GitHub
settings, production workflows, staging, Insights or DNS, or grant release
clearance. The currently hosted review service is deliberately provisional.

## Decision: two separately controlled workflow runs

Keep ordinary PR verification unprivileged. The final main push must run all
existing verification and Insights checks, create a unique sealed Pages artifact,
and perform **no deployment**. Preserve all existing live-build environment
variables and exact consent configuration, checkout history, Node version,
lockfile, validation, browser tests and Lighthouse gates. Set an explicit
artifact retention window (proposal: 14 days, subject to repository limits),
archive the verified build independently before expiry, and record its exact run, attempt and source SHA. Never treat a successful PR build as final-main proof.

The independently operated release coordinator observes and verifies the final
main run, successful exact jobs, Sonar provider/check, repository ID, workflow
revision/digest, current protected main, artifact ID, raw ZIP SHA, exact
`artifact.tar` SHA and canonical public tree. Observe public configuration and
compare independent final-stage content, medical references, links, charts and
illustrations. Provisional review notes are not eligible approval. Classify every
allowed presentation/runtime difference and resolve every outstanding blocker.
No secrets or candidate-controlled signing logic enter Git or the public preview.

After an independent engineering initiator opens an explicit `workflow_dispatch`
release run at protected main, the prepare job has only read permissions. It
receives only identifiers, obtains the original archive by **ID** from the exact
sealed run, verifies its bytes, and never invokes the source build or source code.
Use an independently approved pinned verifier, run in a fresh trusted runner.
The ordinary workflow does not use a privileged `workflow_run` triggered by PRs.

### Why a verified transfer may be necessary

[The deploy-pages v5 implementation](https://github.com/actions/deploy-pages/blob/v5/src/internal/api-client.js)
selects the named artifact in its own run, and rejects duplicate names. The
[Pages REST API](https://docs.github.com/en/rest/pages/pages#create-a-github-pages-deployment)
accepts an artifact ID and an Actions OIDC claim, but cross-run deployment is not
assumed until a safe isolated platform rehearsal confirms it. Prefer the native
same-run artifact path initially. Verify the pinned action implementation rather
than assuming a mutable major tag will always behave identically.

The [official v5 upload wrapper](https://github.com/actions/upload-pages-artifact/blob/v5/action.yml)
creates `artifact.tar` then uploads that file with `upload-artifact`. Use the
already verified tar as the sole uploaded file instead of unarchiving the site
and recreating a tar. A new ZIP wrapper/ID is expected; the tar bytes and complete
public tree must be identical. Use a unique transport artifact name tied to the
publisher run and attempt, non-overwriting upload, bounded sizes, strict path and
marker checks, and explicit source and destination artifact IDs. The independent
observer must download both artifacts and bind the actual transport digest,
source digest, unchanged tar digest, public tree, distinct runs/attempts, and
exact workflow/owner snapshot. It must reject missing, expired, ambiguous,
replaced or re-run artifacts. The owner must see and approve the **transported**
artifact identity as well as the original. `rehearse_pages_transport.py` proves
byte-level transport locally with synthetic ZIPs; it cannot fetch or publish and
does not substitute for the independent API observer or an owner authorization.

## Final release gate (not yet implemented)

1. A separate owner authentication and review snapshot binds final artifact IDs,
   exact source/tree, current required review and changes, receipts, clinical and
   engineering clearance, rollback target and both approved workflows. The
   existing registry rehearsal deliberately lacks real trust keys and authority.
   The offline registry now requires an independent transport receipt bound to this same snapshot; its planned publisher-run observer remains shape validation only.
2. The explicit GitHub `github-pages` environment independently requires the
   release owner's approval, disallows self-approval of the initiating run and
   has no routine bypass. Set the snapshot confirmation to occur once the exact
   environment-gated release job is ready; require a fresh five-minute owner
   confirmation if the proof snapshot changed or the window elapsed.
3. Only this privileged job receives `pages: write` and `id-token: write`. It
   performs no checkout of candidate or executable artifact files, no build,
   no interpolated free-text shell input and no arbitrary URL fetch. Pin its
   separately reviewed actions and independent verification code to exact hashes.
   The coordinator verifies the job's short-lived GitHub OIDC identity against
   issuer/JWKS, explicit audience, repository ID, main ref, exact source and
   workflow SHA/ref, environment, event, run/attempt, initiator and expiry.
   Do not expose a signing key or general publishing credential to candidate
   code; do not put credentials in the workflow input or logs.
4. Under a durable coordinator lock, re-read actual GitHub protections, current
   main, workflow identity, original and unique transport artifact metadata and
   hashes, latest review/incident state, and pending/approved environment action.
   Invalidate if evidence is stale, changed or missing. Atomically consume the
   exact owner authorization for that deployment attempt. A later receipt or
   withdrawal before the final commit-to-publish decision invalidates it. Do not
   issue a reusable grant. On unknown network result, query deployment status;
   never automatically retry a write with unknown outcome.
5. Prevent concurrent source changes during final commit-to-publish via an
   approved release window, protected merge path, admin observation and one active
   publisher lock; require all automated writers to respect that window. GitHub
   and the local database do not share an atomic transaction. This is an explicit
   operational trust boundary, not a claim that arbitrary admin overrides or a
   late remote mutation can be made impossible. Guard the final check-to-call
   interval, record the irreversible publication attempt, and escalate any new
   finding during/after that attempt as a live incident. Never mark live on a
   merely accepted API response. Verify actual public bytes, links, changed
   clinical and illustration targets, search, consent, algorithm and installed
   offline behavior; only then update last-good. Preserve the previous last-good
   archive even if a new release is not accepted. The owner must separately
   authorize any actual rollback, with current privacy and safety checks. Record the archived build’s consent revision and the current receiver compatibility; a rejected legacy revision is intentional, not permission to restore outdated analytics consent or rewind Insights state. Rehearse a fresh reader and an installed B offline copy through A → B → archived A, including an offline return after A has been fetched and activated. Disconnected clients cannot be recalled remotely.
6. Use a durable incident ledger outside rotating candidates. Every unresolved
   serious concern has its own identity, source candidate, affected scope and
   severity; carry it forward fail-closed. Only separate documented resolution
   and independent authorized verification allow a new snapshot. Never clear a
   blocker with a new candidate ID, reinstall, fresh signature or general pass.
   Superseded candidate late negative evidence must still freeze an overlapping
   successor; ambiguous impact freezes the successor until scope is reconciled.

## Local rollback runtime drill

After independently verifying the saved archive, extract it privately and run
`node operations/staging/examples/rehearse-rollback-local.mjs <verified-directory> <tree-sha256>`.
A locally installed test browser is required (optional executable override:
`VALVIA_REHEARSAL_CHROMIUM`). The example serves the exact original on loopback,
adds an invented B marker and worker version only in server memory, and switches
back to archived A. It checks the original tree after the drill, an installed
reader's worker/cache replacement, offline search, fresh reader and zero external
requests. This is not a Pages deployment or rollback permission. It does not
exercise a different live consent configuration, so the receiving service and
archived consent-revision compatibility remain independent prerequisites.

## Administrator migration checklist (for Tudor/repository administrator)

**Do not start this migration without agreed cutover authorization. Freeze
legacy publication before landing the new workflow; do not merge today's draft.**
Current verified public `main` is unprotected; legacy CI has automatic main
Pages deployment. The existing public site must remain serving the exact saved
last-good build throughout setup. No change to domain, DNS or UpCloud required.

- Capture live SHA, exact last-good archive, manifest, current settings,
  workflow identities, current pending runs/deployments, actual collaborator
  roles, Pages source, repository variables (digest only), bot permissions and
  all workflows capable of Pages writes. Confirm owner identity and repository
  administrator authority separately; do not assume Ovi can set repository
  permissions. No unapproved access expansion or new hosting spend.
- Freeze merges/automerges and scheduled writer changes for the agreed migration
  window. Inspect and cancel stale pending deploy runs only after authorization.
  Configure the existing `github-pages` environment **before** landing a new
  main workflow: branch `main` only, no tags, release owner as sole required
  environment reviewer (one of multiple listed reviewers is enough per GitHub,
  not unanimous), prevent self-review, disable admin bypass. Never approve a
  pending legacy auto-deploy. Verify no existing successful or queued legacy
  deploy can publish unnoticed. If any condition is unknown, stop.
- Establish `main` PR-only strict checks pinned to actual GitHub Actions and
  Sonar providers; require up-to-date review, dismissal of stale approvals and
  independent review of the most recent changes, no force push/deletion or
  routine bypass, including admin bypass. Protect workflows, config, release
  verifier and trust-policy changes with independent engineering review. Retain
  existing explicit clinical SME approval and public audit summaries. Verify
  exact Sonar residual original-template dispositions before requiring its main
  status. Do not disable or weaken checks to make the migration pass.
- Migrate the current `content-audit.yml` and `source-watch.yml` direct-main
  commits to narrowly scoped, reviewed PRs; preserve audit records and watcher
  state. Their existing default GitHub token pushes do not normally start a
  push-run. [GitHub's GITHUB_TOKEN documentation](https://docs.github.com/en/actions/concepts/security/github_token)
  also describes approval conditions on workflow-created PRs. Test actual bot
  PR workflow triggering and owner approval; use a minimal dedicated App only if
  necessary and separately approved. No broad bypass or self-review. Disable
  Renovate automerge during cutover; future automated merges must obey the same
  protections and invalidation. Verify the source watcher can still file its
  usual issues and update state without duplicating alerts or losing audit rows.
- Review one migration PR that removes automatic publication from main CI,
  preserves test/consent behavior, sets explicit retention, introduces only a
  protected separate publisher, updates ADR 0005 and CI/rollback/runbook/hazard
  records to match. Configure the environment and protections as above before
  merging. No legitimate release publication occurs until the complete proof
  protocol and rollback acceptance drill pass. If protections prevent merging
  the migration, stop and resolve normally; do not temporarily bypass them.
- Re-observe settings through admin-authorized API/UI after configuration and
  after migration merge. Record the independent protection evidence and exact
  trusted workflow hashes. Test rejection of an unprotected ref, wrong actor,
  wrong workflow, manual launch without registry clearance, stale review,
  invalid artifact, rejected environment, and expired approval against an
  explicitly isolated target. Verify a review-only PR cannot publish. Do not
  create a new live repository/site or test production deploy without approval.
- Rehearse transport, publish and rollback in an isolated target with synthetic
  data; use the last-good real archive only for private byte-level verification.
  Demonstrate a deliberate serious defect discovered during a narrow copy lane
  escalates and prevents release until independent resolution. Recover after
  ambiguous network result without duplicate deployment. Confirm backups and
  restore independently of the ephemeral GitHub artifact.
- First real cutover: separately authorized, truly low-impact copy correction,
  exact final full verified build and protected owner authorization. Confirm the
  live site remains untouched until final approval and restore path is tested.

Official platform references: [environments and reviewer settings](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments),
[Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages),
[branch protection](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches),
[artifact API](https://docs.github.com/en/rest/actions/artifacts),
[Actions security](https://docs.github.com/en/actions/reference/security/secure-use).
