# Frozen public build and protected publication boundary (draft)

The existing live site and private staging remain separate. This draft is not
merged and contains **no automatic Pages deployment**. Its purpose is to make
a verified public build, not to decide that it is clinically approved.

## Public build and archive boundary

- Keep private review application, actual comments, credentials and review
  history outside the public source tree and build inputs. The existing
  production flag guard remains mandatory. Future review UI must extend the
  reserved route, module and record policy using the exact engineering
  handoff; do not rely on the ordinary words “under review”.
- Validate every built public file, regular path, case identity and size.
  Scan exact bytes for reserved staging markers, including decompressed
  Pagefind gzip data with bounded expansion. This is a defence in depth,
  not proof that arbitrary encoded data contains no sensitive information.
- Run the isolation scanner before browser tests, then verify the exact same
  tree again before any build or report artifact upload. A failed or skipped
  isolation check prevents every upload on that job, including diagnostics.
  The synthetic Insights fixture has its own identical isolation boundary.
- Bind CLI path assertions to fixed workspace `dist` and trusted `RUNNER_TEMP`
  public/fixture records, sealed tar and transport paths. Reject arbitrary
  source names, output destinations, linked records and linked tar directories.
- On every successful PR and final main build, create a deterministic, checked
  `artifact.tar` from the exact isolated public tree and inspect its contents
  again. Only a final main push uploads that single tar as `github-pages` with seven-day retention.
  The pinned uploader is the same version used by the official Pages
  artifact action. No `pages: write`, OIDC publishing privilege, Pages
  environment, deploy action or automatic production job is present here.
- The staging suite is included as a third, mandatory CI job on every PR and
  main push. The job verifies the exact PR test merge and both parents, or
  the exact main push revision. A prior PR result cannot substitute for the
  stage suite on the final main build.

```mermaid
sequenceDiagram
    participant C as Public CI
    participant I as Isolation boundary
    participant A as Artifact store
    participant V as Independent verifier
    participant O as Release owner
    participant P as Protected publisher
    C->>I: Check public build before browser/report generation
    C->>I: Recheck exact tree before uploads
    alt Any isolation or test failure
        I-->>C: No build artifact or publication
    else Final main build succeeds
        C->>A: Upload exact sealed artifact.tar, no deploy
        V->>A: Download exact artifact ID and verify ZIP, tar and tree
        V->>O: Present independently verified exact release and snapshot
        O->>P: Separate approval of exact prepared release
        P->>V: Recheck current proof, identity, incident and one-use consent
        Note over P,V: Actual protected publisher authority not installed
    end
```

## Source and transport proof

The independently operated read-only observer collects exact run/attempt,
all jobs and status checks, artifact metadata, workflow bytes and protection
settings from the fixed Valvia GitHub repository. It makes no writes and
cannot sign or grant releases. The source verifier requires all three jobs,
both isolation gates, exact tar sealing steps, independent SonarCloud check,
and exact observed downloaded public tree/tar/ZIP digest. The transport helper
copies the **single unchanged tar** out of the verified ZIP. An independent
observer must then download the separately uploaded transport artifact and
compare its ID, archive digest and exact tar against this source seal. No
candidate rebuild, re-tarring or mutable artifact name is permission to publish.

The release registry now binds both source public-tree and tar digests and
the final-main staging job identity in its CI receipt, and cross-checks the
transport tar. Prior receipts that lack those fields are insufficient.
Actual reviewer, parity, scope, rollback and independent trust keys remain
separate. No proof file or local simulation can grant production access.

## Administrator acceptance

The prepared repo ruleset 31028704 is **disabled**. The protected release
verifier can accept an independently pinned active ruleset as an alternative
to classic protection, but requires exact main-only conditions, no bypass
actors in an administrator-authorized observation, no force push/deletion,
current independent PR approval and conversation resolution, strict up-to-date
required checks (Verify, Verify Insights consent fixture, staging-verification
from GitHub Actions and SonarCloud Code Analysis from Sonar). It independently
checks the effective branch rules, not just the ruleset name. Retain the
existing owner-only, prevent-self-review, no-admin-bypass Pages environment.

Before merging any cutover changes, separately arrange the frozen publishing
workflow, external trusted OIDC/verifier and locked one-use approval, exact
artifact handoff, platform rehearsal of denied and allowed synthetic owner
gates, and actual automation PR creation/workflow-start checks. Do not approve
a legacy waiting Pages job. Admin coordination and production release consent
are not replaced by this code or the isolated hosted review feature.

## Publisher identity and transport handoff

The local transport helper verifies the official ZIP and its canonical tree,
copies the single exact tar without rebuilding or unpacking it, and compares
the tar digest again. The independent coordinator must read fresh actual
GitHub run/attempt/jobs/metadata and compare the transported artifact's ID and
hash with the owner snapshot before issuing any one-use decision.

The identity verifier checks an RSA-signed GitHub Actions OIDC JWT against
fresh trusted issuer JWKS and an independently observed publisher job: exact
repository and numeric owner/repository IDs, pinned subject and custom
audience, protected main ref, exact workflow file/ref/source SHA, environment,
workflow-dispatch event, independently initiating actor, run/attempt/job ID,
GitHub-hosted runner and short expiry. It refuses tokens from an unapproved
reusable job and does not print claims or return a publish grant. The
administrator must verify the actual subject format for this repository
rather than inventing it. OIDC identifies the job, not the reviewer decision.

References: [GitHub OIDC claims](https://docs.github.com/en/actions/reference/security/oidc)
and [effective branch rules](https://docs.github.com/en/rest/repos/rules#get-rules-for-a-branch).
The independently operated coordinator, fresh approved-environment observation,
one-use commit-to-publish decision and actual protected transport/deploy
workflow still need platform verification; no such permission is introduced
by this source-only draft.

Native approval history must show the exact sole approved owner and the
approved Pages environment ID for the first independently initiated publisher
run. The API review history is run-scoped, so a publisher re-run cannot
reuse an approval from another attempt. The final gate requires a freshly
observed active publish job, exact OIDC check-run identity, freshly matching
source/protection/transport evidence and the current owner confirmation.
The private release registry's rehearsal consumes the publisher run and
confirmation in one transaction; its immutable consumed-run record survives
restart and prevents another confirmation from replaying that run. Registry
schema v3 here is an offline release-coordinator rehearsal, not the live
policy-v3 clinical review database. Older rehearsal schemas fail closed
rather than silently upgrading away history.
