# Trust boundary and frozen release registry (local-only prototype)

This milestone introduces executable *denial-first* release evidence
validation and a protected SQLite registry rehearsal. It is not a Pages
publisher, signing service, GitHub configuration change, hosted endpoint,
clinical approval, or approval of the current production release. The
existing real staging service is intentionally provisional-only. No fixture
private key, private clinical note, candidate ZIP, database, or attestation
belongs in Git. The owner-facing publish action remains disabled.

## Independent observations, not arbitrary supplied JSON

A future isolated operator reads the actual GitHub API using its own
restricted read identity, obtains complete (paginated) observations, fetches
the exact approved workflow file at the final main commit, downloads the
immutable Pages artifact, and validates the bytes. A trusted operator key,
not one accessible to candidate/PR code, signs the receipt. JSON passing
shape checks alone cannot prove it was from GitHub.

- `github-release-evidence.mjs` requires the final push to current main in
  the correct repository, approved workflow hash and identity, exact run
  ID and attempt, both successful jobs and every mandatory baseline step.
  It requires **no automatic Pages deployment job in the sealed build**.
  The artifact must match the exact ID, archive SHA-256, main revision,
  time window and attempt, and be unexpired. It verifies the real Sonar
  app ID/slug and success on that exact source, not a check name alone.
- `inspect_pages_artifact.py` independently checks downloaded
  `artifact.tar` inside the ZIP, refuses unexpected entries, absolute or
  ambiguous member names, nonregular links/files, traversal, private
  staging markers, and mismatched archive/tree hashes. It does not
  extract, publish or establish full clinical parity.
- `protection-evidence.mjs` checks observed strict required review/checks
  configuration with pinned check providers, no routine bypass, exact
  authorized GitHub owner as sole environment reviewer, independently
  initiated deployment and the exact main-only branch policy. The approved
  workflow digest and an independently witnessed denied deployment rehearsal
  remain required. It does not alter settings.
- `parity-diagnostic.mjs` compares independently byte-verified trees,
  exact clinical assets and legacy document indexing-only differences.
  It normalizes only explicit staging annotations, reporting controls and
  generated module content hashes for the main-HTML diagnostic. It reports
  all other asset differences and policy pages without silently classifying
  them. The canonical algorithm/saved destination/finder payload comparison
  excludes only the release-label field. It **does not** sign a parity proof.

## Local registry and owner gate

`release-registry.mjs` binds a single sealed candidate to exact source and
tree, prior baseline, two artifact digests, lockfile, workflow and configuration
digests, changed scope and exact run/attempt/artifact. The operator must
reconcile independently verified prior approvals and scope; a census by
itself and provisional review comments are not clinical sign-off.

Each evidence category has an independently configured Ed25519 verifier.
Keys are distinct, no real trust key is shipped, and no caller may introduce
a key during a release. A valid signed receipt is candidate-bound, non-replayable,
time-limited and records its issuing identity. CI, independent changed scope,
current nonprovisional review, production parity, required regression lane,
branch/environment protections, exact frozen transport and last-good rollback rehearsal are all
required. Signed stale negative evidence is retained and freezes the gate.
A later pass cannot erase a blocker. An informational new receipt invalidates
the old owner confirmation. Missing or expired newest observations do not
fall back to older evidence. The owner must confirm the exact current snapshot;
confirmation expires after five minutes and any rehearsal consumes it.

The isolated registry checks the final exact run, attempt, artifact hash
and reviewed snapshot in a serialized transaction immediately before a
**simulation-only** dispatch. It never returns a live publishing credential
or permits production action. A newer finding blocks the rehearsal.
A separate trusted release controller must re-observe current GitHub,
clinical review and incident state while holding the final lock, connect the
private review ledger to the trusted snapshot, bind actual identity and signers, and connect durable incident reconciliation to real review and engineering records. The offline registry now carries unresolved blockers across rotation within one persistent database; known superseded-candidate negative receipts freeze its successor. Separate configured synthetic engineer/reviewer roles must record distinct current resolution evidence on a full successor; no same-candidate passing receipt clears a serious incident. Private
storage, backup, retention, recovery and deployment boundaries require
separate integration tests.

## Verified baseline observations, not a release authorization

On 30 December 2026 the actual public main branch was still unprotected,
with the earlier CI workflow automatically deploying a successful main
push. A draft PR's green result is deliberately inadmissible. The current
private review baseline is a valid review environment but publication is
disabled. The exact already-published last-good Pages archive was preserved
in private authorised storage before expiry; a second independent verifier
reconciled its complete 1,490-file tree. The baseline stage/production
diagnostic found no missing/extra HTML route or unclassified clinical
main/asset differences when the explicit presentation exclusions were applied,
but About and Privacy need independent policy review, generated scripts,
indexes and other asset differences need classification, and runtime parity
is not certified. No clinical approvals were imported.

Before a real release, repository administrators must approve and test
protected main and the explicit owner environment gate. The existing
direct-main scheduled workflows and source-watcher writes must be migrated
without silently reducing protection. The workflow must seal a production
artifact (with explicit suitable retention) and never deploy it automatically
on main. The independently operated publisher must check the same frozen
artifact and invalidate stale or superseded claims; only the owner-approved
artifact, never a rebuild, may reach Pages. Maintain the separately verified
last-good archive and rehearse denial and rollback in isolation first.
