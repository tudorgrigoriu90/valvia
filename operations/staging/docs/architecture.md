# Valvia staging architecture

**Decision record for Dot and the release owner · 30 December 2026**

## One repository, two experiences

Keep the current public GitHub repository. Work in short-lived branches. Use one combined candidate at a time for formal review. A candidate is a numbered snapshot of the exact website, images and settings being evaluated. A reviewer returning on another day should always be able to tell what changed and which decisions still count.

| Surface | Intended behaviour |
|---|---|
| `valvia-echo.se` | Existing GitHub Pages site. Holds the last verified release until the owner explicitly clears a specific successor. |
| `staging.valvia-echo.se` | Proposed UpCloud host with Google sign-in for allowlisted accounts. A discreet orange strip identifies staging and the current candidate. The same address serves protected review tools. No DNS record is needed for the local work. |
| Public branches, PRs and build artifacts | Treat these as public, including draft features. A Google prompt protects the hosted reviewer experience. Anyone with access to public source may still inspect or build the work. |
| Private records | Store comments, decisions, identity mappings, review history, backups and release evidence outside all website branches, artifacts, indexes and public logs. Keep required clinical PR sign-off and approved summaries under the current SME process. |
| `counts` and `insights` | Production boundaries stay intact. Ordinary staging has no submissions, analytics, real search logs or production credentials. Synthetic tests use isolated fixtures. |

The staging hostname is a working configuration choice. If the owner selects `development` instead, change the build origin, preflight allowlist and fixtures, reverse proxy, OAuth callback, cookie scope expectations and browser tests together before provisioning. Operate only one review origin initially.

## Flow from branch to reader

```mermaid
flowchart TD
  A["Public feature branch"] --> B["Unprivileged CI and preview"]
  B --> C["Trusted review candidate"]
  C --> D["Google protected staging"]
  D --> E{"Review complete?"}
  E -->|Changes requested| A
  E -->|Yes| F["Controlled merge and final CI"]
  F --> G["Register final staging and Pages pair"]
  G --> H{"Parity, reviews and tests current?"}
  H -->|No| D
  H -->|Yes| I["Owner confirms exact release"]
  I --> J{"Final locked check passes?"}
  J -->|No| D
  J -->|Yes| K["Publish frozen Pages package"]
  K --> L["Smoke tests and last good record"]
```

Today the checked-in workflow can deploy a green push to `main`. Keep work off that branch until the owner gate is verified. Once the gate is active, merging establishes the final source for the release. Publication is a separate action. A branch preview is never sufficient evidence for publishing a build created later on `main`.

Two builds are necessary because normal staging has a review layer and lacks production collection and offline behaviour. Material intended for readers must match across both. Record the permitted differences and compare clinical meaning, links, sources and illustration bytes independently. The final owner decision binds the specific production output. Rebuilding after approval invalidates it.

## What the reviewer sees

1. **Open staging.** Sign in with an individually allowed Google identity. Show candidate number, short revision, last update and a switch between normal browsing and review. Keep a compact staging label visible in dialogs and fullscreen. Normal browsing preserves clinical interactions.
2. **Select the exact element.** In review mode give eligible items a keyboard-accessible review action. On mobile a tap opens a bottom sheet. On desktop use a side panel. Show the page, breadcrumb, item title, exact state, current and previous versions, and the difference that reopened it. A reviewer can still use the real controls while inspecting the page.
3. **Record a decision.** Offer Approve, Request changes, Investigate, Reject and Add note. Blocking actions require an explanation. A note is informational only. A serious or uncertain issue immediately halts the release. Keep a separate “Report serious issue” control available from every screen, even for an unrelated defect.
4. **Return to the queue.** Group by section and show pending, reopened, ready for re-review, blocked and approved counts with text and icons. Filter by clinical, visual, functional or editorial work. Open the next unresolved item in context. Keep an audit trail and offer a private export for Dot. Never place private text in a public issue automatically.
5. **Correct and recheck.** An engineer explains the fix and marks a blocked item ready. A different authorised reviewer verifies it and records the outcome. A superseded tab becomes read-only. Offer to reopen the new candidate side by side and keep an unsent draft in memory while the reviewer decides how to proceed. No silent resubmission.
6. **Authorise separately.** The owner sees the exact build, outstanding concerns, changed content, regression scope, latest checks, allowed differences and rollback version. The action stays disabled until everything required is complete. A release approval never carries across builds. The release control runs outside candidate-controlled JavaScript.

### A specific example using FAC

A generic comment saying “wrong image” leaves the engineer guessing. Store the location as stable identifiers for the RV function reference row, method, measurement panel, end-systolic frame, overlay state and compact viewer. Give the engineer an authenticated link that restores those controls. The IDs below are design examples. Bind them to actual repository keys verified by the adapter.

| Target | Change made in the example | Next review |
|---|---|---|
| About spelling | Same corrected text | Retain approval |
| Atlas frame selector | Renderer changes | Reopen |
| FAC reference shortcut | Same link still uses the changed selector | Reopen through its dependency |
| Unrelated illustration | Same artwork, renderer, labels and context | Retain approval if all declared inputs match |
| Missing or removed target | Previously required row disappears | Block until there is an explicit reviewed removal with a retained record |

An algorithm review link may select a structural step and branch ID. Store only fixed identifiers defined by the build. Omit patient inputs, user searches, arbitrary URLs, query strings, clipboard content and browsing histories. Exclude screenshots by default. Previous audit findings can be imported into a private triage queue only after sanitisation, reconciliation to stable IDs and duplicate checks. They create no automatic approvals.

## When a quick fix becomes a full release

| Minimum route | Examples | Evidence required beyond the baseline |
|---|---|---|
| Copy | One verified nonclinical text change in a narrowly permitted file | Focused review suffices alongside all baseline checks |
| Standard | Bounded interaction or presentation change | Affected journeys, responsive behaviour and keyboard access |
| Full | Clinical content, thresholds, units, shared behaviour, security, privacy, infrastructure, unknown impact, a serious finding or a failed check | Standard checks plus cross-module regression, clinical impact, installed-client upgrade, a second browser and a rollback drill |

The common baseline includes existing Valvia verification and the Insights fixture, staging isolation, production parity and focused review. The fast route saves review effort and allows quick previews. It preserves current mandatory CI for the final candidate. A medical word, decimal or comparison sign can affect meaning even when a diff is one character.

**Escalation is one-way for the entire release.** When a serious problem appears, stop promotion immediately. Clear all release evidence and owner permission. Preserve the audit trail. Keep the higher route even if the original spelling patch is reverted or the new problem is unrelated. Investigate potential live impact in parallel. Require a documented engineering disposition, independent confirmation on the current candidate, fresh passing evidence and a new owner decision. An unresolved serious problem follows the release even if somebody opens another PR.

A defect discovered after publication starts an incident. Freeze subsequent releases. Check whether the prior version is still safe. Require an explicit owner decision for emergency restoration, verify it and reconcile source history. The [migration plan](migration.md) covers the exact handoff.

## Delivery sequence

| Phase | Deliverable | Exit condition |
|---|---|---|
| 0 · Included here | Local policy, ledger, inspector, tree fingerprints, tests and rehearsal | The fixture proves denial, invalidation and fresh authorisation without deployment. |
| 1 · Dot can start now | Dry-run staging adapter and real target mapping on a branch | FAC and About work end to end on a local fixture. No branch or PR can deploy the exercise. |
| 2 · Prepare the boundary | Isolated release registry, trusted evidence, owner confirmation, protected Pages environment and rollback archive | Demonstrate a denied deployment, expired approval, superseded run and rollback against an isolated target. Verify existing Pages gates before merging changes on main. |
| 3 · Connect hosting | UpCloud, HTTPS, Google callback, role allowlist, review UI, private backups, DNS | Anonymous and revoked users denied, authorised reviewers can deep-link, no live telemetry, backup restored in rehearsal. |
| 4 · First real release | One low-impact editorial change with a deliberate rehearsal of escalation in isolation | Public version changes only on the approved path. Search, Atlas, offline upgrade, consent and rollback checks pass. |

No second permanent development branch, extra production host or repository visibility change is required. Revisit access to draft source if embargoed material ever becomes a requirement.
