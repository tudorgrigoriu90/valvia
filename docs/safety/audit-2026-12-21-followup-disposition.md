# Follow-up audit engineering disposition (2026-12-21)

Purpose: record proposed engineering containment and the outstanding clinical decisions. Audience: engineering, SME, product owner. Updated 2026-12-22.

Baseline main `7822073c9159ae24404bb82bcc290e632e705c9c`. Integrated engineering candidate; the product owner authorised draft preview deployment on 2026-12-22, not clinical approval. See [baseline disposition](audit-2026-12-20-disposition.md) for all 21 original items.

| Finding | Engineering disposition | Clinical/release disposition |
|---|---|---|
| F01 / 01 | Full symptom and LVEF history guards surveillance; unexplained low LVEF with unresolved surveillance eligibility stops. Alternate histories retained; unit and browser regression fixtures. | SME to decide exceptions and wording; no new intervention rule. |
| F02 / 03 | Impossible aggregate marker responses route to editable conflict/no conclusion; unrestricted valid branches retained. Sixteen Boolean combination consistency fixture and browser regression. | Clinical eligibility remains for SME; no score added. |
| F03 / 09 | High-flow vs PPM shortcuts retained only as explicitly labelled source context beneath a no-classification result; BMI-specific caveat retained. | Figure 13 versus Table 7 still requires SME. |
| F04 / 17 | Directory with no current population topics offers explicit category actions and a return link; destination labels include population. Browser regression traverses the actual links. | No automatic population switch. |
| F05 | Malformed/missing marked restriction is a closed branch. Parser rejects malformed/empty/partial arrays and unknown question or answer references fail closed. Existing graph validation continues. | If markup is corrupted, consult original source. Both guard marker and guard payload simultaneously removed cannot be detected by client alone. |
| F06 / 02 | Removed inert fade copies, stale cards return to hidden pool synchronously. Added first-frame regression. | Existing tamponade thresholds remain draft. |
| F07 | Preserved exact Vmax 3–4 and ≥4 operators; flagged exact 4 boundary beside both grades. Generic overlapping-grade warning for adjacent comparable bands; warnings don't alter source. | SME to resolve Figure/Table boundary. Additional overlaps are leads only. |
| F08 | Shared locator formatter preserves Recommendation Table, Figure and Section prefixes. Unit tests cover normal and qualified locators. | Source URLs unchanged. |
| F09 / 21 | Draft badge now applies to unclassed outcomes in interactive and static views. Read-only dry-run inventory includes per-unit digests, source and parameter dependency hashes and explicit approval fields. | No routing, search, cache, indexing or release changes. Reviewed channel excluded from all real use until PO-12 and explicit approvals. |

## SME packet additions

- F01: ESC/EACTS 2025 Figure 7 and Recommendation Table 4. Is asymptomatic surveillance appropriate in any otherwise unexplained LVEF <50% case? Neutral stop added; no exception inferred.
- F02: ESC/EACTS 2025 Figure 11 and Recommendation Table 6. Reconcile valid repair alternatives when risk/durability eligibility is unknown or not met. Contradictory inputs must not be used. Path 6 remains a review question.
- F03/F07: ASE 2024 Figure 13, Table 5 and Table 7. Confirm exact indexed EOA and BMI conditions and 4 m/s boundary; the original shortcut remains labelled source context, not a result.
- F09: PO-12 decision on review scope. Dry-run is an inventory only, not an actual verified release manifest. Approval evidence in tests is synthetic; an approved reviewer and exact dependency fingerprint must be established through the future signed workflow.

Reviewer/date: pending. Decisions: pending.

## Prior audit reconciliation

01–03: see F01, F06, F02. 04: preserve prior risk guard. 05: exercise/RHC uncertainty remains with SME. 06–08: retain inequality display and documented stops. 09–11: F03, preserve source/cohort and TR caveats. 12–16: preserve society filters, source distinction, EACVI/ASE and IE changes. 17: F04. 18–20: retain established switch, source context and size anchors. 21: F09. No previous issue considered clinically reviewed solely because tests pass.

## Verification

- Dependency installation required writable npm cache under `/tmp`. Node 24.24.0.
- Local generation and validation (`node --import tsx pipeline/algorithms/cli.ts`, `node --import tsx pipeline/content/cli.ts`) succeeded. The sandbox blocks the normal tsx CLI's IPC socket.
- Targeted Vitest tests and full coverage run passed; local Astro build generated 332 pages. Integrated mobile and desktop browser tests exercised the new fixtures using local Chromium. CI and live deployment remain separately verified. No claim of clinical certification.
- Review inventory: `node --import tsx pipeline/review/cli.ts` (read-only, zero accepted real approvals; 209 topics/models on baseline). All dependency and source revisions remain explicit. Treat output as a review queue, not release authority.

Rollback: revert the relevant proposed data hunk or separate engineering change. Never deploy a rollback of unrelated content; keep clinical preview status and existing source data until a reviewed correction is available.
