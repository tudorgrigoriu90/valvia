# Phase 1 integration — non-publishing rehearsal

The engineer's December 30 handoff has been integrated as a local-only
operations package. It does not change the website runtime, clinical content,
production deployment workflow, parts of the site already clinically approved,
or the live Insights configuration. The original ZIP is the transfer baseline;
its 24 hash entries were verified before integration. The CSS and content
fixture are not copied into the real website tree.

## Reproduce

Run these commands from the Valvia repository root on Linux. Use Node 24 for
the operations package, Node exactly matching .nvmrc for the website build, and
a dependency cache prepopulated from the exact lockfile with `npm ci
--ignore-scripts`. Do not permit this local fixture to upload to Pages or
UpCloud.

```sh
node --test operations/staging/tests/*.test.mjs
node operations/staging/code/build-local.mjs \
  . ../fresh-local-staging-fixture /absolute/path/to/node22 \
  /absolute/path/to/npm-cache dry-rc1
node operations/staging/examples/real-rehearsal.mjs ../fresh-local-staging-fixture
node operations/staging/examples/browser-smoke.mjs ../fresh-local-staging-fixture/staging-only
```

The optional second argument to the browser smoke is a verified compatible
Chromium executable. The regular CI browser remains mandatory. The adapter
refuses GitHub Actions, a moved baseline, an existing output, or an unexpected
source substitution. Reconcile the adapter with a newer baseline, rather than
overriding the check. It uses a fresh local clone, no inherited analytics or
approval settings, no deployment credentials, and offline dependency install.
The local fixture adds punctuation to the About team heading to demonstrate
a text change. It is not a request to change About in production.

The adapter builds first, retaining existing content validation, Atlas
requirements, CSP hashing, navigation inventory, Pagefind, and inactive
Insights removal. It creates a separate staging-only tree with one visible
candidate bar per ordinary document, noindex, no offline registration or
worker files, no sitemap, and public report/email actions disabled. Existing
embedded templates and redirect semantics are preserved. The clean output is
not modified by wrapping. A full static inspection and link check run on the
wrapped output. The synthetic reviewer does not enter patient data.

The exact FAC Reference row, guide target, two images, overlays, clinical
source and renderer inputs are included in the conservative dependency
fingerprint. The native page-to-Atlas link is not changed. The scope is a
three-item real-target rehearsal only, **not** a complete site review manifest.
The renderer fingerprint change in RC2 is fictional. It is not a newly
discovered clinical problem. The local publication analogue contains no
deployable site and cannot invoke Pages.

## Verified outcome, 30 December 2026

- Source baseline: `5f4f178f54166cadec64110c77397062a3afaf18`.
- 64 operations tests passed (60 from the original handoff and 4 local
  integration negative/positive tests).
- Two clean local builds using Node 22.23.4 produced the same wrapped tree:
  1,484 files, 564 marked ordinary staging documents, zero preflight violations
  and zero broken internal links. Digest:
  `45ce26f6b54de27e9e56a61185532b3cf2cbd79110b9fbfe89214ebf830fd975`.
- The existing Atlas build checks passed, including 164 entries, 333 two-way
  reference links, 388 acquisition associations and the separate navigation
  check of 505 linked rows and 511 destinations.
- Supplemental Chromium 153.0.8010.0: desktop 1366×900 and mobile 390×844
  local checks verified candidate banner, actual FAC end-diastolic to
  end-systolic navigation with correct Atlas state and contextual return,
  synthetic About text, no worker, no Cache API entries, no enabled offline
  controls or external/submission traffic, failed fresh offline navigation.
  The official Playwright binary download was unavailable; this is not full CI
  or a hosted sign-out test.
- The synthetic release queue denies RC1 immediately after a serious finding,
  leaves the known-good local fixture active, retains the About item while
  reopening the dependent FAC/renderer items in RC2, refuses full-check
  clearance without a fresh owner decision, and allows a separate owner
  rollback only against matching immutable bytes. The local rollback also
  revokes the release decision. All evidence and roles used here are explicitly
  synthetic and never valid for a published release.

## Actual deployment boundary, checked read-only

The repository's main SHA matched the baseline. Main was reported unprotected,
no rulesets were returned, and no queued or in-progress Actions runs were
returned. The existing `github-pages` environment has one branch policy
restricting it to main, with no required-reviewer rule in the returned
protection rules. The Pages settings endpoint returned 404 without privileged
access, so we did not infer its settings from that response. Existing CI uses
Pages deployment after both jobs pass on a main push. None of these settings
were changed.

Before any actual cutover, the owner and repository administrator must validate
the existing environment gate, issuer/role identities, trigger identity and
self-review behaviour. Rehearse a denial on an isolated target; do not make a
test push to main. Migrate content-audit and source-watch direct-main writes,
retaining audit/deduplication and the expected required checks. These remain
separate engineering decisions from the local rehearsal. No staging output or
review data should be uploaded as an artifact in the public repository.

## Remaining real work

The operations package is a phase-one rehearsal, **not production release
control**. A protected candidate registry, private dashboard and exact-target
review API, trusted CI evidence adapter, serialized publication and rollback,
real production parity review, protected Pages environment, deliberate bot
writer migration, authenticated UpCloud staging, Google OIDC and DNS are
still required. The hosted service must be authenticated before every file
and endpoint, support safe role revocation and stale finding inbox, and
demonstrate no cached content after sign-out, no collector traffic, and a
tested restore. Do not mix in clinical audit proposals or do a release until
the corresponding scope is reviewed and explicitly authorised.

## Supplemental local in-context reviewer prototype

The operations-only shell and loopback synthetic service add a private queue and
review mode to the actual compiled staging copy. They deliberately support only
the About heading, FAC reference row and FAC viewer as the first review scope.
A fresh, independently hashed review copy has 1,486 files. The browser test
starts a loopback-only process using synthetic session credentials and writes
the SQLite file outside the served tree. The user-facing actions are real local
ledger mutations, not simulated clicks. They are **not clinical approvals**.

```sh
node operations/staging/examples/review-browser.mjs ../fresh-local-staging-fixture
```

With the same supplemental Chromium, the test denied anonymous direct page,
image, script and review API access, required CSRF for mutations, rejected stale
versions, saved an exact About approval on desktop, and submitted a synthetic
FAC change request on mobile. That action escalated the same release to full
regression and persisted on reload. Revoking the synthetic session denied
subsequent page, live asset and API access. A fresh offline navigation failed;
no service worker, Cache API entries, or external traffic were observed.

This is not a hosted authentication service; do not install the fixture
service on UpCloud. It cannot issue real identity, role or publication
authority. The production integration still needs the actual Google OIDC
allowlist, private session lifecycle, stale negative report queue, role and
candidate authorization on every request, comprehensive typed review target
graph, trusted CI receipts and serialized real publication control. The local
UI has no real user identities or review records and cannot authorize a deploy.

Repository-wide Prettier, ESLint, TypeScript (zero errors/warnings; one
pre-existing tooling deprecation hint), all 1,536 existing unit tests with
unchanged coverage requirements, and Markdown link validation passed on the
local integration branch. The supplemental review UI is also linted and
formatted. Full hosted production CI and real deployment remain separate.
