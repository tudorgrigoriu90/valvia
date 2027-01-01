# Element review ledger

This executable reference model stores one ordered sequence of candidates per database. It runs locally on Node 24 with the built-in SQLite module. The default database exists only in memory. All fixtures are synthetic.

Run from the package root.

```sh
node --test tests/ledger.test.mjs
```

## Contract for the staging service

Use a fresh candidate ID for every build, even one that reverts to an earlier revision. Bind this ID to the release record and its immutable build metadata. Every candidate must declare its immediate predecessor. Pass null explicitly for the first candidate only.

| Operation | Return or consequence |
|---|---|
| `new Ledger(filename)` | Use a path outside the web root, or omit it for an ephemeral database. Call `close()` when done. |
| `register({id, previous, targets}, actor)` | Engineer registers the complete snapshot atomically. Returns the candidate ID. |
| `summary(id, expectedRequired)` | Returns candidate, ready, targets and blockers. Supply the independent list of required IDs for release decisions. |
| `decide(id, targetId, version, action, actor, note)` | Validates the actor, state and expected version. Returns the new integer version. |
| `comment(id, targetId, version, text, actor)` | Appends a nonblocking note. Returns the new integer version. |
| `history(id, targetId)` | Lists this candidate's immutable review events for the target in version order. |

Each actor has a stable internal ID and an engineer or reviewer role. A trusted adapter must obtain both from the authenticated server session. Do not bind a request body to this object. Engineer registration in production should come from the trusted build process. Clinical review rights must be scoped to the appropriate reviewer assignment. This local module accepts trusted role inputs and makes no identity checks.

A target has a stable ID, a lower-case 64-character hexadecimal SHA-256 digest, an optional scope, an optional array of dependency IDs in `dependsOn`, and a boolean `required` defaulting to true. IDs and scopes support up to 256 ASCII characters in the pattern defined by `idOK`. The ID identifies the same item across revisions. Keep the scope stable across ordinary text corrections and change it when the intended population or method changes.

## What should invalidate an approval?

Generate the target digest from the clinically or visually meaningful content in a trusted build step. Canonicalise key order, preserve meaningful array order, and include a schema version. Exclude timestamps, release numbers and the review controls themselves. The ledger computes an effective digest that also incorporates target identity, scope, required status and the effective digest of every declared dependency. Dependency list order alone is ignored.

| Example | Inputs to include |
|---|---|
| Reference parameter | Value, comparison operator, units, population, context, exceptions, source edition and locator |
| Atlas illustration | Anatomical asset bytes, overlay, frame, crop, annotations, renderer and clinically relevant display conventions |
| Guide from a row | Origin row, destination article, slot, panel, selected method, context and measurement instructions |
| Algorithm decision | Eligibility, prompt, branch conditions, named destinations, outcomes, source, applicable exclusion rules and renderer |
| Interface review | Component, shared styles, labels, keyboard and mobile behaviour, image-layer state if relevant |

The dependency graph is a review dependency graph. Ordinary navigation backlinks do not imply a dependency. If two elements genuinely invalidate one another, represent their shared meaning as one upstream target. Record the selected frame or algorithm step using a versioned structural ID. Keep patient details, entered measurements and clinical answers outside the review record.

The model compares against the immediate predecessor only. Unchanged approvals keep their original reviewer and candidate in `approvedBy` and `approvedOn`. A changed target or changed upstream dependency starts pending, as do added targets. A revert after a change also starts pending. An open issue survives the change. A previously ready item whose content changes needs a new handoff.

Missing dependency IDs, duplicate IDs, cycles, omitted prior targets, downgrading a required item, an empty scope and an all-optional candidate are refused. To withdraw a feature in this model, retain an explicit withdrawal record at the same target ID with changed content and update its dependants. Have a reviewer confirm the withdrawal. A trusted comparison against the real build must establish that it was actually removed. Keep unresolved issues across any future change of release train.

## Decisions and release coordination

- A reviewer can approve a pending item or open a blocking request with `changes` or `rejected`. Either role can flag `investigate`. Each blocking action requires a note.
- The engineer addresses an open issue and records `ready` with evidence. The target still blocks release. A reviewer must record `approved` with a resolution note to clear the issue. The ledger keeps all prior events.
- Use `comment` only for information. It increments the version even though it preserves the decision. For an issue that might change safety, explicitly block it and record a release-level finding. An engineer handoff alone never resolves a release-level finding.
- If a serious issue appears during a spelling correction, raise the release-level finding immediately even when the affected code is unrelated. The release controller owns escalation, evidence invalidation and retesting. Production integration must commit the block and the escalation together or block promotion until reconciled.
- Version starts at zero **per candidate and target**. Every write carries all three coordinates. A stale version or superseded candidate must prompt a refresh and explicit retry. The tests exercise two database connections reading the same version before one writes.
- On release, retrieve a fresh `summary(candidate.id, candidate.required)`. A missing, extra or unresolved required target, an optional target with an open issue, a superseded candidate, or any error must block promotion. Compare the candidate and the reviewed version set with the release controller's authorised snapshot. Immediately recheck and serialize the final promotion with incoming review and escalation events. A ready review summary alone grants no deployment authority.

## Limits of this model

One current disposition and one reviewer approval per item are supported. If several issues apply to the same target, the reviewer must verify the whole outstanding history before closing it. Independent issue threads, multiple required signatories, role assignments and external release orchestration need a service integration. SQLite transactions protect the local transitions and insert-only triggers guard against accidental updates and deletes. A database owner can change the file. The event history has no independent tamper evidence. Preserve the file privately, control access, back it up and rehearse recovery.

This module accepts manifests and content digests from its caller. It cannot detect a missing dependency that the build never described. Generate the expected scope independently, reconcile the manifest against actual changed files and routes, and use full review whenever that mapping is uncertain. Validate note sizes, render notes as plain text, keep notes private, and never publish this database or review history with the site.
