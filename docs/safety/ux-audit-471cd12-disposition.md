# CH-145 — UX audit disposition (23 December 2026)

Baseline: `471cd12fc532f1c87500490d1c4105e1a5c09710`. Implemented the owner-provided
`Valvia_UX_Audit_471cd12.md`. This is a presentation and interaction release, not a new
clinical validation. The SME sign-off for 0190e10 remains applicable to the unchanged clinical
content. No YAML under content/, clinical algorithm graph, schema, measurement, threshold,
source registry, review date, or review state was changed. The educational-reference disclaimer,
source caveats, age and modality restrictions and future draft controls remain.

## Disposition

| Ticket | Implementation and acceptance |
|---|---|
| U01 | Resolve canonical anchors after context restoration and on history/hash changes. Offer explicit, temporary source overrides, restore the saved choice, and require an explicit population/view switch for incompatible content. Never substitute a different row for a missing anchor. |
| U02 | Invalidate every prior request at input time. Isolated search worker catches index/fragment failure, old list is cleared, truthful error/partial status and retry; category fallback and independent valve finder survive. |
| U03 | Print CSS expands visible citations, prints selected population/view/society/build, uses stacked records for wide tables, and preserves original cell, denominator, cohort, value, units, source and footnotes. No hidden or incompatible pathway is made actionable. A4 and Letter PDFs checked. |
| U04 | Eleven explicitly reviewed *presentation layouts* (all eight preview examples plus three context examples) slice canonical exact text using SHA-256-guarded UTF-16 offsets; CI fails stale mappings, renderer falls back to intact prose. Other notes remain intact. Appendix A is an individual layout-review queue, not an instruction to automatically split clinical text. |
| U05 | Plain checklist markers get a dedicated track; classified badges and values retain existing meaning, association and order. |
| U06 | Content-derived, versioned static finder index covers 112 models, 491 exact row anchors, 448 explicit size associations. Position/type/manufacturer filters, model/code/size parser, preserved original labels, exact-source labels, lazy load, retry, no implied nearby-size or model equivalence. |
| U07 | Offer multiple visit-specific row links (e.g. all three Magna Ease 23 records), exact row focus/highlight, stable copy link, full table, structured Back restoration without free-text persistence. |
| U08 | Live horizontal overflow cue and single native table; selected-row layout uses the original cells and notes. Compact and printed attribution only shares exact source/observation/footnote tuples. Single-source cells receive their exact original locator in compact/printed view. |
| U09 | Global accessible search, one search instance per document; exact model and parameter links, result grouping and paginated, truthful result counts; search never writes query data to storage/URL/analytics. |
| U10 | Compact long-topic contents disclosure plus algorithm shortcuts and return links; sticky desktop rail/current-section signal; canonical links and existing source comparisons retained. |
| U11 | Population visible alongside view selection; zero-availability source buttons disabled, explicit recovery retained; inaccessible age preference fails closed until age explicitly selected. Finder replaces redundant catalogue filter. |
| U12 | Previous answer, read/revise earlier answers, local reset and global reset; obsolete descendants removed. Parallel IE panels preserve independent answers unless globally reset, and age/navigation clears answers. Existing nodes and guard rules unchanged. |
| U13 | Inline glossary term/alias/expansion filter, alphabet links, live count, hash recovery; accessible dismissible glossary panel from parameter rows, real glossary link fallback, original clinical row units untouched. |
| U14 | Three most recent topics with Show all; independently saved public topic/section and model IDs, current-build title/path resolution, distinct position names, move/remove/clear, stale-anchor notice, storage failure handling and privacy disclosure. No clinical answers, values or free-text queries saved. |
| U15 | Collapsed change summaries with counts, topic/category filter, public Git links and explicit SME sign-off record. Per-section and model-row issue links carry public route/build/source locator, plus copyable reference with no user-entered text. |

## Validation and release boundary

- Review status is not equivalent to regulatory approval or clinical outcome validation.
  Future substantive clinical edits require new SME review according to the existing sign-off policy.
- Tests cover actual static HTML and browser controls; unit coverage includes genuine DOM fixtures.
  Earlier-release automated cache/recovery testing does not certify disconnected clients before reconnection.
- Physical phone VoiceOver/TalkBack, physical printed output and observed clinician task completion
  require human/device sessions and remain acceptance follow-ups. No actual patient inputs were used.
- Keep the remaining structured-note layout review queue separate from medical rewriting. Any change
  in semantics, qualifiers, numbers, source, cohort or logic is a clinical change, not visual formatting.

### Clinical preservation comparison

The previous actual build and the integrated UX build were rendered and compared on all 346
HTML index routes (344 sitemap routes plus generated redirect/non-indexed routes). After
whitespace-only normalization and excluding new UI-only controls, comparison found zero
differences in 295 note blocks, 182 tables (ordered cells, row IDs, applicability and individual
footnote links), 40 decision-tree node pools (node IDs, complete text, next/guard/choice attributes),
53 checklists, 671 citation summaries and 505 footnote records. The clinical source files and
generated clinical graph/schema files also compare byte-for-byte unchanged against 471cd12.
All 114 populated topics retain their exact prior review date and status; no draft ribbon is
suppressed by a blanket style rule.

### Integrated browser and release checks

- Full desktop and 360px mobile Chromium suite: 744 passed, 18 existing skips; 1,122 unit tests
  passed, including safety-critical coverage gates. Typecheck, content validation and internal
  links passed (557 content files, zero errors, ten previously documented overlap warnings).
- All 344 sitemap destinations checked at 320, 360, 390, 768 and 1440 CSS pixels: 1,720 checks,
  zero document overflow or navigation errors. Selected light/dark screenshots inspected.
- Eight actual PDFs (A4 and Letter for Magna Ease, Homograft, SAPIEN 3 and normal aortic
  dimensions) generated and extracted with population, society and relevant source locators intact;
  browser tests verify visible rightmost cells, exact row provenance, markers and print scope.
- Updated from the actual cached 471cd12 build: new worker activated, old cache was removed,
  saved ASE preference was retained, shared ESC link recovered with explicit consent and the three
  exact Magna Ease 23 visit links worked offline. An already-open legacy tab may lose its fragment
  during the existing mandatory service-worker refresh; re-entering the shared URL after update
  restores the intended target. This does not disable automatic refresh of stale clinical content.
- Lighthouse identified a mobile first-paint layout shift from an expanded server-rendered contents
  menu that subsequently collapsed. The menu now starts collapsed, with desktop enhancement and
  native no-JavaScript disclosure intact; search controls reserve their space before initialization.
