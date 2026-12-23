# CH-146 — Subtopic pictogram pilot

Baseline: `65727c7175b14a217d1c8951d978dbcd7b0395ab`. Owner-provided engineering brief:
`Valvia_Subtopic_Pictograms.md` (23 December 2026).

## Decision and implementation

Technically feasible and implemented as the brief's three-card **pilot**, not a site-wide rollout.
Infective endocarditis alone opts its direct-child list into the three supplied, original 48-unit
SVG drawings: criteria list, scalpel and ultrasound sector. All drawings are decorative, neutral,
static, 24 CSS px, excluded from accessibility names and noninteractive. The existing heading icon,
card labels, order, navigation, population filters, descriptions and chevrons remain unchanged.
There is no new runtime, dependency, external asset, metadata field or clinical content migration.

The registry is separate from the category-icon fallback. Unknown ID means no artwork. If any
visible sibling lacks a drawing, every card in that list falls back to the original text-only layout;
a unit gate checks the complete live sibling set. Homepage, related and cross-category pointer cards,
leaf headings, search, data, tables and pathways stay unchanged. Print uses original card padding.
Rollback is removal of the single direct-list opt-in.

## Evidence

- Exact HTML comparison of all 347 generated documents with the baseline, using the same build
  version and excluding only CSS/CSP style hashes and the three expected decorative SVGs/class
  additions, found zero other differences. Built JavaScript and Pagefind file manifests are byte
  identical. No clinical YAML, review record, graph, model, source or threshold changed.
- The full three-card layout was compared at 320, 360, 390, 768 and 1440 CSS pixels in Chromium.
  The TTE/TEE card at 360 px grows from 50 to 74 px, as predicted; all other card heights match the
  baseline. Visible titles are untruncated. Both themes and wide layout were visually inspected.
- A deliberately incomplete registry fixture was built separately and rendered three ordinary
  text-only cards. Unit and browser fixtures cover the actual sibling IDs, links, focus and keyboard
  navigation, icon-area click, Back, Children gating, no spillover into other lists, five widths,
  dark/forced colours, 200% text enlargement, print and automated accessibility checking.
- All six targeted cases also passed in WebKit 26.6 (desktop Safari and iPhone-style emulation)
  against a local HTTPS server with the production CSP intact. This is not a physical Apple-device test.

## Remaining human validation

This change retains existing SME approvals because it does not change any approved clinical meaning.
The drawings are not interpretive aids. The pilot has not established improved clinician recognition
or preference. A brief physical-device and Safari session with clinicians should check first-click
accuracy, hesitation, interpretation of the scalpel (including possible confusion with an edit pen),
and preference before expansion. Do not deploy additional illustrations without a distinct,
complete sibling set and review of any clinically meaningful cue.

## Local release gate

All automated checks passed: format, lint, typecheck, 1,126 unit tests including coverage gates,
750 Chromium desktop/mobile browser tests (18 existing skips), six supplementary WebKit cases,
content validation (557 files, zero errors and ten existing overlap warnings), generation and link
checks. Independent local Lighthouse checks at Home, MR severity grading, RV dimensions and the
pilot each scored 1.00, LCP 949–1,339 ms, CLS below 0.001 and script transfer below 52 kB. A real
baseline service-worker cache was superseded and deleted; offline the three new glyphs rendered,
Children gating still hid the cards, and Adults reopened the exact TTE/TEE indications destination.
The candidate remains local pending explicit owner permission to push; GitHub CI/production checks
follow that permission. No physical device or clinician usability study was performed.
