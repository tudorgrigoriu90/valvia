# Quality of life and reference navigation audit

**Purpose:** Engineering disposition of the revised owner-approved 23 December 2026 audit against 2d36be0. **Audience:** maintainers and clinical owner. **Updated:** 2026-12-23.

Scope: Q1–Q10 and F2–F6 only. Model bookmarks are model-level; no study history, personal input, clinical computation, patient-specific data, or edits to approved clinical YAML. Source, age, modality, disclaimer and review status remain authoritative.

| ID | Implementation |
|---|---|
| Q1 | Finder history retains exact public model/row IDs, numeric requested size, missing-size flag, structured filters and version. Restore verifies index identity and all anchors; incompatible state asks for a fresh lookup. Raw query excluded. |
| Q2 | Explicit same-tab finder return uses a one-use session handoff verified against source and destination; no guessing browser history depth. Ordinary Back remains browser-controlled; direct links open the finder instead. |
| Q3 | Stable identity operations reread device state; storage events and pageshow refresh views. Web Locks serialize simultaneous supported-browser writes; older browsers use immediate reread fallback. |
| Q4–Q5 | Three-item homepage preview and expanded searchable/reorderable list, direct category and saved links, count-sensitive Cancel-first clear confirmation, focus restoration. |
| Q6 | Visible label remains first in distinct accessible save, share and report names. |
| Q7 | Build-generated age metadata at topic, block and parameter anchors; other-population result group and explicit warnings; target gates unchanged. |
| Q8 | Ranked registered label, alias/name, complete word, prefix then substring; local no-match offers intentional global search. No new terms. |
| Q9 | Duplicate complete visit segment suppressed only when already delimited in setting; all original cohort/evidence and row anchors unchanged. Incidental model group labelled separately. |
| Q10 | Compact menu triggered by label footprint or count, named multi-algorithm choices and filter-aware counts. |
| F2 | One build-generated record per top-level interactive pathway (including one parallel entry), searchable by name and accessible from Home. |
| F3 | Canonical section URL only, copied beside save controls; existing report reference retains source/build detail. |
| F4 | Local saved-ID filter over latest 50 content changes: current topic/source/parameter relations and exact model file IDs, review-only designation for known sign-off. No assertion about a complete history. |
| F5 | Registered-source-ID index grouped by document/edition and topic, locators deduplicated; links to original sections and external sources. |
| F6 | Focus highlighted row via existing selector and original table renderer, preserving evidence and print layout. |

```mermaid
flowchart TD
  F[Finder using exact public model index] --> H[Versioned structured history]
  H --> M[Model table / row utility]
  M --> R[Verified same-tab return]
  R --> H
  B[Stable model or topic/section bookmark] --> S[Device-only saved list]
  S --> C[Local filter of 50 public Git changes]
  Y[Approved content] --> A[Pathway names and source-use index]
  A --> T[Original clinical scope and source]
```

Validation uses the existing unit, coverage, content, lint, type, link, browser, accessibility and performance gates. No thresholds are lowered. Browser-level tests use fictional reference navigation tasks. Physical devices and actual screen readers remain human review steps.

## Local release validation

- Formatting, zero-warning ESLint and strict Astro type check pass. 1,167 unit/integration tests pass; coverage 95.53% statements, 89.01% branches, 95.29% functions, 96.48% lines, including all configured safety-critical targets.
- 557 clinical content files, zero errors and the ten existing disclosed overlap warnings; no content or schema diff. The production-base build and internal link checker pass. 346 sitemap pages, including Algorithms and Sources used in Valvia, and 638 precached URLs.
- Initial full 846-case Chromium mobile and desktop regression: 813 passed, 18 existing skips, 15 failures. Twelve were caused by duplicate accessible parent-topic names or unscoped selectors for the two newly distinct contents/pathway menus. Algorithm links now have their own distinct accessible name and parent context as accessible description; tests target the intended section menu and assert all duplicate destination controls are hidden by the source filter. Three existing long pathway/worker tests timed out under concurrency. Final root-base focused rerun passed all 108 cases including the previously failing navigation and source-filter checks; serial safety/offline rerun passed all 32 cases, including all prior timeout cases, with the original assertions and timeouts. All 828 non-skipped cases thus passed across the complete run and final retests.
- New end-to-end coverage includes missing-size return, row changes, direct row focus and Children gating, cross-tab bookmarks, cancelling clearing, 5/10/25/100 bookmark preview height, exact glossary matching, direct algorithm discovery, population labels, canonical section copy, source return focus, and bounded saved-only change filtering. WebKit 26.5 independently exercised finder return, focus row, cross-tab saves, clear cancellation, algorithm search and source-return focus.
- Compared 341 original rendered clinical tables, decision figures, threshold lists and structured notes against the pre-pictogram baseline; exact equality after removing scoped style attributes and normalizing the deployment base. Verified 399 parameter anchor age metadata values against their actual rendered row and section, no mismatches. All 130 icons remain on 31 primary directories, and no duplicate IDs in the previously published pages.
- Expanded the existing Lighthouse budgets to eight local test routes without changing the configured limits. Initial extra checks exposed layout shift from revealing the finder and change-filter controls after rendering. Reserve their final layout with initially disabled, inert controls; enable them only after the script initializes. The subsequent 54 browser checks covering affected finder, change-history, search and QoL workflows pass. All eight routes meet the unchanged performance, LCP, CLS and script-size limits on the quiet final checks: Home 100, primary MR 100, RV dimensions 99, Algorithms 100, Sources 100, What's new 100 (up from 78), catalogue finder 100 (up from 95), diastolic special populations 99. Final affected-route LCP 931/1,303 ms and CLS 0/0 respectively.
- Thirty page-level layout samples across 320, 360 and 1,440 px on ten affected/new pages had no horizontal document overflow; both new index routes passed axe WCAG-tagged checks.
