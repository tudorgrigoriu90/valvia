# Valvia: Task plan

> **Purpose:** single source of truth for task status and the push log. Updated in **every push** (see `CLAUDE.md` §9).
> **Audience:** Claude Code sessions, software engineer, product owner.
> **Last updated:** 2027-01-01
> **Task details and acceptance criteria:** [`product/valvia-backlog.md`](product/valvia-backlog.md)

Status values: `todo` · `in progress` · `done` · `blocked` (with reason) · `dropped` (with reason) · `manual` (engineer task; Claude prepares checklists and verifies where possible).

## Current status

| | |
|---|---|
| Release in progress | **R0: Walking skeleton** |
| Last completed | CH-156 · Combined QoL 1–5 integration candidate |
| Next up | Complete the combined QoL validation and obtain deployment approval. The candidate is not yet published. |

### CH-156 · Combined QoL 1–5

Integrate the five-goal handoff on main revision `68d2cd4`: explicit section switch resets, 206 individually approved navigation pictograms, simplified Atlas entry and disabled TEE choice, coordinated illustration layer readiness, and viewport-filling live controls. Preserve approved clinical payload, source references, locked Home sections and exact destinations. Validate the entire candidate before branch review and separate authorization for production.

### CH-155 · TTE Atlas

Implementation is complete on the branch. [Release checks and rollback](safety/approved-tte-atlas.md) apply before any live cutover. The private CH-153 authoring workflow remains separate.

## Next up: R0 sequence

R0 exit criterion: the SME approves a real content PR from the phone and sees it live on GitHub Pages.
Suggested order (one push each):

1. TS-01.1.1 → TS-01.1.4: ADRs (site generator, hosting, content as code, search)
2. TS-01.2.1: repository structure
3. TS-01.2.3 + CH-1: TypeScript/ESLint/Prettier, then test tooling with coverage thresholds (two pushes)
4. TS-01.3.1, TS-01.3.2: CI (on push to `main` and on PRs) and deploy to GitHub Pages
5. TS-01.3.4, TS-01.2.5: CODEOWNERS, content PR template (no hosted previews, ADR 0005)
6. TS-02.1.1, TS-02.2.1–TS-02.2.7, TS-02.3.1–TS-02.3.2: core schemas (one task per push)
7. Minimal leaf page for one node (e.g. 3.2.1.2 *Primary MR → severity grading*)
8. First content PR (SME approval) → live
9. In parallel, engineer: TS-08.1, TS-08.3, TS-08.4, TS-01.3.5 (`manual`)

## Workflow changes vs backlog v0.3

The user set the following rules on 2026-11-02 (recorded in `CLAUDE.md`); they supersede backlog §0 working rules 1–2:

- Code, config, tests and docs are committed **directly to `main`**; only **data updates** (`/content/**`, source registry) go through PRs, approved by the SME.
- One task per push; TDD; coverage ≥ 80 %; README updated every turn; this plan updated every push.

Content PRs target `main` as base and are reviewed in the PR (summary + diff); no hosted previews and no `gh-pages` branch (ADR 0005, 2026-11-02).

Initial content seed (PO-3, 2026-11-02): Claude fetches the sources and pushes the first content directly to `main` as `status: draft`, labelled "Not yet clinically reviewed" on the site; later changes go through SME-reviewed PRs.

Consequences: TS-01.2.5 needs only a content PR template; TS-01.3.5 ruleset must allow direct pushes to `main` while a CI path guard rejects direct changes to `/content/**`; the engineer reviews code after it lands on `main`.

## Backlog

### EP-00: Discovery & SME validation (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-00.1 | Taxonomy validation with SME | 2 | in progress | SME answers applied (taxonomy v0.3); F2–F5 open |
| TS-00.2 | Record SME decisions in `/docs/decisions` (✅ answers received 2 Nov 2026; F1 answered: z-score datasets cited by ESC/ASE included; follow-ups F2–F5 open) | 1 | done | Decision log: PO, SME-1 to SME-11, open questions, implementation decisions to confirm |
| TS-00.3 | Competitor scan (ESC Pocket Guidelines app, ASE app, others); define differentiation | 2 | todo |  |
| TS-00.4 | Confirm delivery waves (all content P1) and success metrics | 1 | todo |  |
| TS-00.5 | Agree emergency-rollback rule with SME (engineer may revert, never add or change values) | 1 | todo |  |
| TS-00.6 | Usability test of clickable prototype with 3 echocardiographers (incl. 1 paediatric) | 1 | todo |  |

### EP-01: Foundation, CI/CD & Claude Code workflow (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-01.1.1 | ADR: static site generator (Astro vs Eleventy) | 2 | done | Astro chosen ([ADR 0001](adr/0001-static-site-generator.md)) |
| TS-01.1.2 | ADR: GitHub Pages hosting, PR previews, meta-CSP and static redirects | 1 | done | Deployment/preview parts superseded by [ADR 0005](adr/0005-pages-actions-deploy-no-previews.md) |
| TS-01.1.3 | ADR: content as code (YAML in Git) | 1 | done | [ADR 0003](adr/0003-content-as-code.md) |
| TS-01.1.4 | ADR: client-side search (Pagefind) | 1 | done | [ADR 0004](adr/0004-client-side-search-pagefind.md) |
| TS-01.2.1 | Repo structure: `/site`, `/content`, `/schema`, `/pipeline`, `/docs` | 2 | done | Added `/core` for framework-free domain logic |
| TS-01.2.2 | `CLAUDE.md`: architecture, coding conventions, content-modelling rules, units, DoD | 2 | done | Workflow rules from user: direct-to-main for code, PR for data only |
| TS-01.2.3 | TypeScript strict, ESLint, Prettier | 1 | done | TS 6 (typescript-eslint not yet compatible with TS 7); 13 moderate dev-only audit findings via minimatch, left to Renovate |
| TS-01.2.4 | Renovate config with auto-merge for patch/minor on green CI | 1 | done | Engineer installs the Renovate app (manual) |
| TS-01.2.5 | PR templates: code PR; content PR (clinical change summary table, sources, preview link, reviewer checklist) | 1 | done | Also covers the TS-06.3.1 reviewer checklist |
| CH-1 | Test tooling: Vitest + coverage thresholds (≥ 80 % global, 100 % safety-critical modules), Playwright, `npm run verify` | 2 | done | Added for CLAUDE.md rules (TDD, coverage); not in backlog |
| CH-2 | Internal link checker (Markdown docs + built site, offline), run in CI | 1 | done | Built test-first; external URLs deliberately not checked |
| CH-3 | Fix: Prettier formatting of 404 page pushed with TS-01.3.2 | 0 | done | Push was not gated on verify exit code; now always gated |
| CH-4 | Generate TypeScript types from JSON Schema (`npm run gen:types`) with a staleness test | 1 | done | First part of TS-02.2.4 (types); plausibility checks stay in TS-02.2.4 |
| CH-5 | Deploy via GitHub Actions Pages; drop `gh-pages` branch and hosted PR previews; PR site artifact | 1 | done | PO decision 2026-11-02 |
| CH-6 | Content loader: read all YAML, keep published number text, cross-file integrity (ids, references, tree), run all rules; `npm run validate:content` in verify and CI | 3 | done | ADR 0003 step 3; implements FT-02.2/02.3 rule wiring |
| CH-7 | Fix: formatting pushed with TS-02.2.4; plan update missed | 0 | done | Heredoc broke the verify-gated command chain; now plan edits run before the gate |
| CH-8 | Record PO decisions (direct-to-main, no previews, initial content seed without approval) and the seed rules | 0 | done | Starts TS-00.2 (decision log) |
| CH-9 | Give generic leaf titles their parent context (search results, tabs) and fix a truncated title | 0 | done | Ids and slugs unchanged |
| CH-10 | Population-aware tables: grading rows per population, normal-range tables (population columns), threshold lists | 1 | done | Completes the normal-range part of TS-04.3.1 |
| CH-11 | Exclusive range bounds (minExclusive/maxExclusive) in schema, display, tables and discrepancy comparison | 1 | done | Needed for ASE 2025 right heart grading (> x to ≤ y) |
| CH-12 | Compare discrepancies within a topic only (thresholds are condition-specific) | 0 | done | False positives seen between MR, TR, AR and prosthetic AR vena contracta |
| CH-13 | Own static server for E2E (Astro 7 preview can detach into the background) | 0 | done | Mirrors GitHub Pages: base path, directory index, 404.html |
| CH-14 | Velocity-time integral quantity displayed in cm | 0 | done | VTI thresholds (e.g. tricuspid inflow > 60 cm) |
| CH-15 | Inline critical CSS with CSP hashes to remove the render-blocking round-trip; make LCP ≤ 1.5 s blocking | 1 | done | LCP ~1.5 s on Lighthouse slow 4G (TS-05.2.1) |
| CH-16 | Fix: CI lint failed since TS-05.3.1 (Astro env types missing before build) | 0 | done | Local verify passed on a stale .astro/; now verified from a clean state |
| TS-01.3.1 | CI: build, schema validation, unit tests, Lighthouse CI, axe, broken-link check | 3 | done | Schema validation, axe, Lighthouse and link checks join CI with their own tasks (EP-02, CH-2, TS-07.4.2, TS-05.2.1) |
| TS-01.3.2 | Deploy to GitHub Pages via Actions on merge to `main` | 1 | done | Actions Pages deploy since CH-5 ([ADR 0005](adr/0005-pages-actions-deploy-no-previews.md)) |
| TS-01.3.3 | PR previews with `pr-preview-action` (deploy, comment link, clean up on close); exclude previews from search engines | 2 | dropped | PO decision 2026-11-02: no `gh-pages` branch; content PRs reviewed in the PR (ADR 0005) |
| TS-01.3.4 | CODEOWNERS: `/content/**` → SME only; everything else → engineer | 1 | done | CODEOWNERS now only matters for `/content/**` PRs |
| TS-01.3.5 | Branch ruleset on `main`: PR required, required checks, CODEOWNER review, auto-merge allowed, delete branch on merge; admin bypass reserved for emergency reverts | 1 | manual | Adapt: allow direct pushes for code; block direct changes to `/content/**` (CI path guard) |

### EP-02: Content model & source registry (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-02.1.1 | Topic node schema: `id`, `slug`, `title`, `parent`, `order`, `synonyms`, `population`, `wave`, `status` | 2 | done |  |
| TS-02.1.2 | Encode taxonomy v0.2 as content tree (unpopulated nodes hidden) | 2 | done | Direct to main per PO-3; hiding of unpopulated nodes is a site behaviour (EP-04) |
| TS-02.1.3 | Stable ID & URL policy; static redirect pages on slug rename | 2 | done |  |
| TS-02.2.1 | Parameter schema: name, abbreviation, unit, modality, view/method note | 2 | done | Unit/quantity consistency enforced in TS-02.2.7 |
| TS-02.2.2 | Value schema: population qualifiers, grade, operator, value/range, unit, context, caveats, citation | 5 | done | Modality field added by TS-02.2.6; numeric plausibility in TS-02.2.4 |
| TS-02.2.3 | Content block types: grading table, normal range table, criteria checklist (favourable / challenging / unsuitable), threshold list, note, algorithm reference (link to source) | 3 | done |  |
| TS-02.2.4 | JSON Schema + generated TS types; plausibility checks (unit vs parameter, monotonic grades) | 3 | done | Generated types delivered in CH-4 |
| TS-02.2.5 | Paediatric qualifiers: `ageGroup` (adult / paediatric), age band, BSA band, z-score reference (as published, no computation) | 1 | done |  |
| TS-02.2.6 | Value-level `modality` (Echo / CT / CMR) | 1 | done |  |
| TS-02.2.7 | Unit layer: store as published, display in house units (NFR-15), original on tap; exhaustive conversion tests | 2 | done | 100 % coverage; display conversion superseded by PO-4 (CH-18): values shown as published, conversion used only for comparisons |
| TS-02.2.8 | Prosthetic valve catalogue schema: position, type, model, size → expected values with citation | 2 | done |  |
| TS-02.3.1 | Source schema incl. status, supersession, allowed-society check and `citedBy` for cited z-score datasets | 2 | done |  |
| TS-02.3.2 | Per-value citation locator (table, figure, section, page) | 1 | done | Source existence is checked by the cross-file loader (planned) |
| TS-02.3.3 | Seed registry from taxonomy Appendix A (content PR, SME verifies) | 2 | done | Initial seed per PO-3; values only from documents read in full |
| TS-02.4.1 | Build-time discrepancy detection | 3 | done | 100 % coverage |
| TS-02.4.2 | Supersession → history data (current vs previous recommendations) | 2 | done |  |
| TS-02.4.3 | Unit tests with fixtures (agreement, disagreement, superseded) | 2 | done |  |

### EP-03: Clinical content production (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-03.0.1 | Content YAML templates + content guide (modelling, citing, units, history, modality, paediatric values) | 2 | done |  |
| TS-03.0.2 | Content status page (per node: draft / in review / published; wave) | 2 | done |  |
| FT-03.1 | 1 Chamber size & function (W1) | 8 | in progress | 9/12 leaves seeded as draft, SME approved current populated content; 1.1.4, 1.5, 1.8 need ESC/EACVI documents |
| FT-03.2 | 2 Diastolic function & filling pressures (W1) | 5 | in progress | 5/5 leaves seeded as draft, SME approved current populated content |
| FT-03.3 | 3.1 VHD: aortic valve (incl. TAVI considerations, AR TAVI) (W1) | 10 | in progress | AR and AS grading done (ASE/EACVI); AS 3.1.1.2–3.1.1.6 from ESC/EACTS 2025 done; AR intervention thresholds and TAVI for AR (ESC/EACTS 2025) done; 3.1.3 BAV pending |
| FT-03.4 | 3.2 VHD: mitral valve (primary/secondary MR, TEER feasibility, repair likelihood, MS, MAC) (W1) | 10 | in progress | Primary MR (ASE 2017) done; MR 3.2.1 from ESC/EACTS 2025 done (TEER feasibility needs Supplementary Table S2, not supplied); MS and MAC (ESC/EACTS 2025) done |
| FT-03.5 | 3.3–3.5 VHD: tricuspid, pulmonary, multiple & mixed (W1) | 5 | in progress | TR, PR, TS, PS done (ASE); TR criteria, mechanism, intervention and transcatheter notes (ESC/EACTS 2025) done; 3.5 multiple/mixed pending |
| FT-03.6 | 3.6 VHD: infective endocarditis (W1) | 3 | done | ESC 2023 endocarditis (supplied PDF) |
| FT-03.7 | 4.2–4.6 Prosthetic valves & valve interventions (grading, PPM, post-repair, BVD) (W1) | 8 | in progress | 9/12 leaves seeded as draft, SME approved current populated content; 4.2.4, 4.5.3, 4.6 need ESC/EACVI documents |
| FT-03.8 | 4.1 Prosthetic valve reference values by model and size (W2) | 8 | in progress | Catalogue and supplemental observations reviewed; issue #13 closed; additions require fresh review |
| FT-03.9 | 5 Pulmonary hypertension & right heart (W1) | 6 | in progress | Right heart (ASE 2025) done; PH definitions, echo probability, RV–PA coupling and exercise notes (ESC/ERS 2022) done; acute PE (ESC 2019 PDF not supplied) and paediatric PH pending |
| FT-03.10 | 6 Cardiomyopathies & heart failure (W1) | 8 | in progress | HCM (ASE 2022) done; ESC 2023 HCM additions, DCM/NDLVC, ARVC, RCM, hypertrabeculation done; amyloidosis red flags, HF LVEF categories (ESC 2026 HF, not yet registered) pending |
| FT-03.11 | 7 Pericardial disease (W1) | 3 | done | Pericardial (ASE 2013): 7.1-7.3 done; ESC 2025 effusion size, 7.4 pericarditis criteria and algorithms done |
| FT-03.12 | 8 Congenital heart disease, paediatric & adult (W2) | 10 | in progress | 5/15 leaves seeded as draft, SME approved current populated content; ten leaves need ESC/ASE CHD documents not yet obtained |
| FT-03.13 | 15 Paediatric echocardiography (normal values, function, PH, cardiomyopathies) (W2) | 8 | in progress | 3/6 leaves seeded as draft, SME approved current populated content; 15.2–15.4 need cited z-score datasets or ESC documents |
| FT-03.14 | 9 Stress echocardiography (W2) | 5 | in progress | 6/6 leaves seeded as draft, SME approved current populated content |
| FT-03.15 | 10 Aortic disease (W2) | 3 | in progress | 2/3 leaves seeded as draft, SME approved current populated content; 10.2 needs an ESC document |
| FT-03.16 | 11 Cardio-oncology (W2) | 3 | in progress | 2/2 leaves seeded as draft, SME approved current populated content |
| FT-03.17 | 12 Cardiac masses & embolic sources (W2) | 3 | done | EACVI 2021 embolic sources (supplied PDF) |
| FT-03.18 | 13 Special populations (W2) | 3 | todo | 0/3 leaves with own values; 13.2 Athletes points to 6.8 (pointer page, CH-67); 13.1 pregnancy needs the ESC 2025 pregnancy PDF; 13.3 points to 1.8, which is still empty |
| FT-03.19 | 14 Reference & methodology (glossary, units, DuBois BSA, formulas) (W1) | 2 | done | CH-60 to CH-64; BSA convention open as SME question F8 |

### EP-04: Navigation & lookup UX (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-04.1.1 | Mobile-first clickable prototype: home, category list, leaf page, compare view, history, search | 3 | todo |  |
| TS-04.1.2 | Design tokens, light/dark theme, system font stack, Valvia wordmark and icon | 2 | done | Wordmark/icon included; society badges are TS-04.1.3 |
| TS-04.1.3 | Society badges (ESC, EACVI, ASE, joint) with text label + colour | 1 | done |  |
| TS-04.2.1 | Home: grid of root categories + search bar | 2 | done | Search bar deferred to TS-04.4.2 |
| TS-04.2.2 | Drill-down list pages with breadcrumbs | 3 | done |  |
| TS-04.2.3 | Leaf page with section anchors and "jump to" menu | 3 | done |  |
| TS-04.3.1 | Responsive grading / normal-range table component | 5 | done | Normal-range table layout follows with NORM content |
| TS-04.3.2 | Criteria checklist component (e.g. TEER feasibility) | 3 | done |  |
| TS-04.3.3 | Source chip + citation popover; original-unit popover | 3 | done | Society badges are text-only for now (TS-04.1.3) |
| TS-04.3.4 | Discrepancy marker + side-by-side comparison view | 5 | done | E2E pending first ESC/ASE disagreement in content |
| TS-04.3.5 | Society filter toggle (localStorage, wrapped in try/catch) | 2 | done |  |
| TS-04.3.6 | Caveats/footnotes rendering (e.g. "not valid in AF") | 1 | done |  |
| TS-04.4.1 | Pagefind index incl. synonyms, abbreviations and valve models | 3 | done | Valve model names join with the prosthetic catalogue (TS-02.2.8) |
| TS-04.4.2 | Instant search UI (mobile keyboard friendly) | 2 | done |  |
| TS-04.5.1 | Stable deep links to topics and parameter anchors | 1 | done |  |
| TS-04.5.2 | "Last reviewed" date and content version on every page | 1 | done |  |
| TS-04.6.1 | Last 10 viewed topics on home screen (localStorage) | 2 | done |  |
| TS-04.7.1 | Adult / paediatric switch (global, persisted) | 2 | done | Replaced by the four-category switch (PO-5, CH-20) |
| TS-04.7.2 | "Previous recommendations" history view (source, year, superseded by) | 2 | done | E2E pending superseded content |
| TS-04.7.3 | Modality badges (Echo / CT / CMR) | 1 | done |  |
| TS-04.7.4 | Prosthetic valve picker (lookup only) | 3 | done | Delivered as the catalogue on node 4.1 (CH-80, PO-9) |

### EP-05: Mobile, performance & offline (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-05.1.1 | Breakpoints (360 / 768 / 1024) + real-device test matrix (iOS Safari, Android Chrome) | 3 | done |  |
| TS-05.2.1 | Lighthouse CI budgets (LCP, JS weight, CLS) as blocking checks | 2 | done | LCP blocking after CH-15 |
| TS-05.2.2 | System fonts, SVG-only icons; analytics beacon is the only third-party script | 1 | done |  |
| TS-05.3.1 | Web app manifest ("Valvia"), icons, installability | 1 | done | PNG icon sizes can be added if a store or older browser needs them |
| TS-05.3.2 | Service worker precaching all content pages + search index | 3 | done |  |
| TS-05.3.3 | Update prompt + content version display | 2 | done |  |
| TS-05.3.4 | Offline indicator | 1 | done |  |

### EP-06: Guideline update pipeline with PR-based approval (MVP; watchers in R1.1)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-06.1.1 | Scheduled GitHub Action (weekly) with failure notification | 1 | done |  |
| TS-06.1.2 | PubMed E-utilities / Crossref queries: EHJ, EHJ-CI, JASE (+ ESC journals for paediatric/CHD); guideline / recommendation / consensus types; echo keywords | 5 | done |  |
| TS-06.1.3 | Page-change watchers: ESC guideline list, EACVI recommendations page, ASE guidelines page | 3 | done |  |
| TS-06.1.4 | Deduplication and state (JSON state file in repo) | 2 | done |  |
| TS-06.1.5 | Errata/corrigendum detection for registered sources (Crossref update relations) | 3 | done |  |
| TS-06.2.1 | Issue per candidate with metadata and mapped affected topics | 3 | done |  |
| TS-06.2.2 | Claude Code GitHub Action triggered by `new-source` label; prompt references `CLAUDE.md` content rules; monthly spending cap | 3 | blocked | Needs the Claude credential as a repository secret (TS-08.3, manual) |
| TS-06.2.3 | Source acquisition: download open-access PDF, else request attachment in the issue | 2 | done |  |
| TS-06.2.4 | Clinical change-summary generator for the PR body | 3 | done |  |
| TS-06.3.1 | Content PR template with reviewer checklist ("values match source", "population/units correct", "discrepancies labelled", "history correct") | 1 | done | The content PR template (TS-01.2.5) has the reviewer checklist; wording updated for PO-4 in TS-06.2.4 |
| TS-06.3.2 | Enable auto-merge on content PRs once approved and green | 1 | manual | Repository setting "Allow auto-merge" plus the main ruleset (TS-01.3.5) by the engineer |
| TS-06.3.3 | Stale-PR reminder and escalation job | 2 | done |  |
| TS-06.3.4 | Verification run: fresh Claude context re-reads the source and compares every changed value; required status check; the SME can override a false mismatch with a PR comment | 3 | blocked | Needs the Claude credential (TS-08.3) and the reviewer persona (TS-06.3.6) |
| TS-06.3.5 | SME quick guide (1 page): reviewing a content PR in the GitHub mobile app | 1 | done |  |
| TS-06.3.6 | Claude clinical-reviewer persona (built and maintained by the engineer with SME input): echocardiography-expert review prompt and checklist, run as the verification run on every content PR; second reviewer, advisory only, never approves | 2 | manual | Engineer with SME input |
| TS-06.4.1 | Auto-generated "What's new" page from merged content PRs | 3 | done |  |
| TS-06.4.2 | Audit trail: approver, timestamp, source recorded in CHANGELOG + Git history | 1 | done |  |
| TS-06.4.3 | Rollback runbook (revert PR → redeploy) | 1 | done | Delivered as [`docs/runbooks/emergency-rollback.md`](runbooks/emergency-rollback.md) in TS-08.6 |
| TS-06.5.1 | "Report an issue" link per value: prefilled GitHub issue form, with a `mailto:` fallback for users without GitHub | 2 | done |  |

### EP-07: Quality, compliance & legal (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-07.1.1 | EU MDR qualification memo (MDCG 2019-11 reasoning), incl. paediatric z-score references shown as published without patient computation; external review if unclear | 3 | done |  |
| TS-07.1.2 | Intended-use statement + disclaimer ("verify against the original guideline") | 1 | done | Legal wording to be reviewed with the MDR memo (TS-07.1.1) |
| TS-07.2.1 | Copyright assessment: numeric values vs reproduced tables (incl. prosthetic model/size tables from guideline appendices); algorithms linked only; request permissions from ESC (OUP) / ASE (Elsevier) where needed | 3 | done |  |
| TS-07.2.2 | Content policy: own-format tables, no copied figures, always cite and link | 1 | done |  |
| TS-07.3.1 | Hazard log (wrong value, wrong unit or conversion, missing indexation, adult value shown for a child, superseded value shown as current, wrong population) + mitigations | 2 | done |  |
| TS-07.3.2 | Pre-release content audit per wave: 100 % of values verified by the verification run and approved; SME spot-checks a random 10 % sample against the PDFs | 3 | todo |  |
| TS-07.4.1 | Manual screen-reader pass (VoiceOver, TalkBack) | 2 | todo |  |
| TS-07.4.2 | Playwright E2E at mobile viewport (browse, search, compare, history, adult/paediatric switch, prosthetic picker, offline) | 3 | in progress | Browse, search, category switch, offline, breakpoints covered at 360 px; compare and history have no real data yet (fixture tests TS-02.4.3); picker blocked (TS-04.7.4) |
| TS-07.5.1 | Cookieless analytics + privacy notice | 1 | done |  |

### EP-08: Engineer setup, release & operations (MVP)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-08.1 | Create public repo `valvia`; enable GitHub Pages (source: GitHub Actions); enable secret scanning + push protection | 1 | manual | Pages enabled (Source: GitHub Actions) and `gh-pages` deleted 2026-11-02; secret scanning/push protection still to confirm |
| TS-08.2 | Check name availability (domain, EUIPO trademark search); buy domain; DNS; custom domain on Pages; enforce HTTPS | 1 | manual | Domain `valvia-echo.se` bought at Loopia (2026-11-09); checklist in CH-29 |
| TS-08.3 | Install Claude Code GitHub Action; add credentials as repo secret; set spending limit | 1 | manual |  |
| TS-08.4 | SME onboarding: GitHub account with 2FA, GitHub mobile app, notification settings, 15-min walkthrough of a sample PR | 1 | manual |  |
| TS-08.5 | Analytics account + uptime monitor (free tiers) | 1 | manual |  |
| TS-08.6 | Runbooks: content update, emergency rollback, rotating secrets | 2 | done |  |
| TS-08.7 | Closed beta (SME + 3–5 colleagues), feedback collection, triage | 3 | todo |  |
| TS-08.8 | Go-live checklist | 2 | done |  |
| TS-08.9 | Private staging workspace and public artifact isolation | — | in progress | [Integration and verification](under-review-workspace.md). Awaiting full CI and separate host acceptance. |

### EP-09: User accounts (v2)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-09.1 | Spike: Supabase vs Firebase (cost, EU data residency, free-tier limits; Supabase free projects pause when inactive) | 2 | todo |  |
| TS-09.2 | Google sign-in | 2 | todo |  |
| TS-09.3 | Microsoft sign-in (personal + work accounts) | 3 | todo |  |
| TS-09.4 | Facebook sign-in (needs Meta app review + business verification; confirm value first) | 3 | todo |  |
| TS-09.5 | Account page: sign out, delete account (GDPR art. 17), export data | 3 | todo |  |
| TS-09.6 | Privacy notice update, DPA with provider, record of processing (`manual` parts by engineer) | 2 | todo |  |
| TS-09.7 | Auth as isolated client-side island so content pages stay within the performance budget | 2 | todo |  |

### EP-10: Favourites (v2)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-10.1 | Star/unstar any node (category, subcategory, leaf) | 3 | todo |  |
| TS-10.2 | Favourites section on home + dedicated screen | 2 | todo |  |
| TS-10.3 | Cross-device sync with offline queue | 3 | todo |  |
| TS-10.4 | Import device-local "recently viewed" on first sign-in | 1 | todo |  |

### EP-11: Admin content management (v2)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-11.1 | Roles: reader, editor (admin, GitHub collaborator), approver (content CODEOWNER) | 2 | todo |  |
| TS-11.2 | Git-based CMS at `/admin` with forms generated from the content schema | 5 | todo |  |
| TS-11.3 | Add / rename / move categories with stable IDs and generated redirects | 3 | todo |  |
| TS-11.4 | Edit values with source picker from registry; cannot save without citation | 3 | todo |  |
| TS-11.5 | CMS editorial workflow opens a PR; verification run + approval apply | 2 | todo |  |
| TS-11.6 | Manage source registry (mark superseded, add errata) | 2 | todo |  |

### EP-12: Notifications for favourites (v2)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| TS-12.1 | On merge to `main`, GitHub Action computes changed node IDs from the content diff | 2 | todo |  |
| TS-12.2 | Per-user preference per favourite: instant / weekly digest / off | 3 | todo |  |
| TS-12.3 | Digest email via free email tier (e.g. Resend), one-click unsubscribe, batching | 3 | todo |  |
| TS-12.4 | In-app "updated since your last visit" badge | 2 | todo |  |
| TS-12.5 | Optional web push (stretch) | 3 | todo |  |

## Change request 2026-11-09 (decisions PO-4 to PO-6)

The product owner asked on 2026-11-09 for three changes ([decision log](decisions/README.md)). All topics are still `status: draft`
and none has been SME-reviewed, so the content parts belong to the initial seed (PO-3) and are pushed to `main`.
Order: one push each, top to bottom (TS-07.5.1 was finished locally first and ships right after the plan update).

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-17 | Plan update: record PO-4 to PO-6 and plan the tasks below | 0 | done |  |
| CH-18 | PO-4, units as published: show every value in the unit the guideline prints (no conversion to house units, no "original on tap"); the unit layer is kept only to compare values across sources for discrepancy detection; update `CLAUDE.md` §12, `docs/units.md`, content guide, about page, E2E | 2 | done | Supersedes NFR-15 house units and TS-02.2.7 display conversion |
| CH-19 | PO-5, schema: value-level `technique` (`TTE` default, `TEE`, `stress`; TEE and stress only with modality Echo); generated types; validation fixtures; content-model docs | 2 | done |  |
| CH-20 | PO-5, category switch: header switch Adults · Children · TEE · Stress echo (replaces Adults/Children); values, sections, topic lists and notices follow the chosen category (TTE values by age group, TEE and stress values by technique); stored on the device; E2E at 360 px and desktop, axe | 3 | done | Replaces the TS-04.7.1 switch |
| CH-21 | PO-5, taxonomy: add a top-level "Transoesophageal echocardiography (TEE)" branch; tag existing stress values (low-flow AS dobutamine stress, diastolic stress test) with `technique: stress` | 1 | done | No stress values existed to tag; stress content comes with CH-24/CH-25 |
| CH-22 | PO-6, content: abnormality grades (normal, mildly, moderately, severely abnormal) for chamber quantification where ASE/EACVI 2015 publishes them (LV size and volumes, LV mass, RV, LA/RA) | 2 | done | LA volume and LVEF already graded |
| CH-23 | PO-6, content: audit the other seeded leaves (right heart 2025, diastolic, strain, HCM, pericardial, prosthetic) for published mild/moderate/severe abnormality grades and add them | 2 | done | Only RV diastolic rows missing (source conflict, SME question F7) |
| CH-24 | PO-5, content: stress echo in ischaemic heart disease (ASE 2020 guideline) | 3 | done | Taxonomy 9.1 |
| CH-25 | PO-5, content: stress echo in non-ischaemic heart disease (EACVI/ASE 2017 recommendations): valvular, diastolic, pulmonary pressure, HCM | 3 | done | Taxonomy 9.2–9.4 |
| CH-26 | PO-5, content: TEE, cardiac source of embolism (ASE 2016 guideline): LAA, atrial septum, aortic atheroma | 2 | done |  |
| CH-27 | PO-5, content: TEE, regurgitation after percutaneous valve repair or replacement (ASE 2019) and intraprocedural TEER imaging | 3 | done |  |
| CH-28 | PO-5, content: TEE screening before structural heart interventions (ASE) | 2 | done | Only values the document publishes |
| CH-30 | Strengthen the discrepancy test 'keeps different populations, grades, contexts and modalities apart': its overrides change `value` but not the published text that is compared, so it passes trivially | 0 | done | Found during CH-19 |
| CH-31 | Fix: E2E tests hard-coded the `/valvia/` base path; CI red once `VALVIA_BASE=/` was set for the custom domain | 0 | done | Found on CI run of CH-30 |
| CH-29 | TS-08.2 checklist: custom domain `valvia-echo.se` (Loopia DNS → GitHub Pages, `VALVIA_SITE`/`VALVIA_BASE` variables) in `docs/ci-cd.md` | 0 | done | Engineer performs the DNS change (`manual`) |

## Content batch 2026-11-10 (ASE documents for the empty categories)

The product owner asked for more content (2026-11-10). Initial seed rules apply (PO-3: `status: draft`, values only from
documents read in the session, one subcategory per push). Order: Children first (the category is still empty), then
the empty adult categories. ESC/EACVI-only documents still wait for PDFs supplied by a person.

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-32 | Plan update: content batch 2026-11-10 | 0 | done |  |
| CH-33 | Content: rheumatic heart disease (ASE 2023 guideline): echo criteria in children and adults | 2 | done | Children + valves |
| CH-34 | Content: targeted neonatal echocardiography (ASE 2024): neonatal cut-offs | 2 | done | Children (15.x) |
| CH-35 | Content: cardiac surveillance in paediatric cancer (ASE 2023) | 2 | done | Children + cardio-oncology |
| CH-36 | Content: thoracic aorta in adults (ASE/EACVI 2015): normal dimensions and thresholds | 2 | done | Aortic disease (10.x) |
| CH-37 | Content: repaired tetralogy of Fallot (ASE 2014) | 2 | done | Congenital (8.x) |
| CH-38 | Content: transposition of the great arteries (ASE 2016) | 2 | done | Congenital (8.x) |
| CH-39 | Content: ASD and PFO (ASE 2015) | 1 | done | Congenital (8.x) + TEE |
| CH-40 | Content: adult cancer therapy (ASE/EACVI 2014) | 2 | done | Cardio-oncology (11.x); check overlap with ASE 2025 strain |
| CH-41 | Content: echocardiography in adult hypertension (ASE/EACVI 2015) | 1 | done |  |
| CH-42 | Content: LVAD and temporary mechanical support (ASE 2024 update; the 2015 document is superseded) | 2 | done | Heart failure |
| CH-43 | Content: young adult competitive athletes (ASE 2020) | 1 | done | Special populations |

## Content batch 2026-11-13 (empty leaves from documents already obtained)

The product owner asked to continue until nothing is left (2026-11-13). Initial seed rules (PO-3). Each push fills one
subcategory from a document already downloaded from asecho.org; leaves that need ESC/EACVI-only documents stay empty.

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-44 | Plan update: content batch 2026-11-13 | 0 | done |  |
| CH-45 | Content: PH and right heart (5.x) from ASE 2025 right heart: PH definitions, echo probability, RV–PA coupling | 2 | done |  |
| CH-46 | Content: IVC and RA pressure (1.6) from ASE 2025 right heart | 1 | done |  |
| CH-47 | Content: diastolic special populations, HFpEF and diastolic stress (2.3–2.5) from ASE 2025 diastolic | 2 | done |  |
| CH-48 | Content: aortic stenosis sub-leaves (3.1.1.2–3.1.1.5) from EACVI/ASE 2017 | 2 | done |  |
| CH-49 | Content: MR/TR mechanism and secondary MR (3.2.1, 3.3.1) from ASE 2017 native regurgitation | 2 | done |  |
| CH-50 | Content: regurgitation after transcatheter interventions (4.5) from ASE 2019 | 2 | done |  |
| CH-51 | Content: prosthetic reference values by model and size (4.1) from ASE 2024 appendix | 3 | dropped | Superseded by CH-79 to CH-84 (PO-9); Values are mean ± SD per model and size: catalogue schema done (TS-02.2.8); per the copyright assessment (TS-07.2.1) it waits for permission from Elsevier/ASE, requested by the engineer |
| CH-52 | Content: masses and thrombus (12.1–12.3) from ASE 2016 embolism | 1 | done |  |
| CH-53 | Content: endocarditis (3.6) from ASE 2016 embolism | 1 | done |  |
| CH-54 | Content: cardiomyopathies (6.x) from ASE 2025 strain and others | 2 | done |  |
| CH-55 | Content: coarctation and acute aortic syndromes (8.6, 10.3) from ASE/EACVI 2015 aorta | 1 | done |  |
| CH-56 | Content: paediatric z-scores and HCM in children (15.x) | 1 | done |  |
| CH-58 | Units and quantities for values printed in mm/mmHg (RV–PA coupling), Wood units (PVR), g/m (LV mass/height), cm/s² (accelerations) and mL/min/kg (indexed flow) | 1 | done | Needed by CH-45 and earlier deferred values |
| CH-57 | Content: contrast echocardiography (9.5) from ASE 2018 UEA update | 1 | done |  |

## Methodology leaves (FT-03.19, 2026-11-13)

Root 14 *Reference & methodology* has four empty leaves. The glossary is generated from the parameter registry so it
cannot drift; the other leaves are short notes, and formulas only from documents read in the session (PO-3 seed).

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-60 | Plan update: methodology leaves; SME question F8 (BSA formula) | 0 | done |  |
| CH-61 | `parameter-glossary` block type: lists every registered parameter (abbreviation, name, synonyms, quantity unit) | 1 | done |  |
| CH-62 | Content 14.1 glossary leaf using the generated block | 1 | done | Needs CH-61 |
| CH-63 | Content 14.2 units and indexation conventions and 14.4 about the sources (notes) | 1 | done | BSA wording waits for F8 |
| CH-66 | Plan sync: content feature status per leaf, EP-06 tasks that need the Claude credential or settings | 0 | done |  |
| CH-67 | Show taxonomy cross-links: See also lists and pointer pages for empty leaves that point to a topic with content | 1 | done | Found while syncing FT-03.18: `seeAlso` was stored but never shown |
| CH-65 | Fix the page reference in F8 (journal p. 120, not 'p. 8 of the PDF') | 0 | done |  |
| CH-64 | Content 14.3 key formulas transcribed from documents read in the session (rendered-page check) | 2 | done |  |

## Change request 2026-11-29 (decisions PO-7 to PO-9)

The product owner asked (2026-11-29): handle the SME's comments automatically, apply the published corrections (incl. the
PAAT/RVET contradiction), use DuBois when unspecified, add a prosthetic valve catalogue from the ASE 2024 appendix,
add the SME as code owner and replace the logo. ESC content from the supplied PDFs was pushed by the product owner
(FT-03.3 to FT-03.17, 2026-11-29).

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-72 | Plan update and decisions PO-7 to PO-9; CLAUDE.md §3.3 and §12 | 0 | done |  |
| CH-73 | Apply the TnECHO correction (JASE 2024;37(7):722): RVET/PAAT ≤ 4.0 and PAAT/RVET ≥ 0.25 (issue #6) | 1 | done |  |
| CH-74 | Answer the erratum issues: correction texts are behind the publisher's bot protection; ask for the text in each issue | 0 | done | Fixes then follow through CH-77 |
| CH-75 | CODEOWNERS: `/content/**` → ovidiu40k (TS-01.3.4) | 1 | done |  |
| CH-76 | BSA: DuBois unless specified (PO-8) on the 14.2 leaf; F8 closed | 1 | done |  |
| CH-77 | SME comment handler: runbook, scheduled Claude task that applies the SME's comments and replies | 2 | done |  |
| CH-78 | New minimal logo (the current mark reads as a peace sign) | 1 | done |  |
| CH-79 | Prosthetic catalogue schema: manufacturer and model fields | 1 | done | Extends TS-02.2.8; the group (bioprosthetic / mechanical / transcatheter) follows from `type` |
| CH-80 | Prosthetic catalogue logic and pages: node 4.1 becomes the catalogue (its five empty leaves removed); position → group → manufacturer → model → size table (TS-04.7.4) | 3 | done |  |
| CH-81 | Catalogue data: surgical aortic prostheses (ASE 2024 Table A4) | 3 | done | SME to confirm: group for models without a printed type (Epic, Trifecta, Trilogy, 3F Enable, Inspiris Resilia, Intuity, Edwards Mosaic, Avalus, Perceval → bioprosthetic); homograft peak gradients 1.7 / 1.4 mmHg as printed |
| CH-82 | Catalogue data: surgical mitral prostheses (Table A5) | 2 | done | SME to confirm: Hancock II and Medtronic Mosaic rows identical as printed (caveat on both); group for Epic, Mitris, Mosaic (type not printed) |
| CH-83 | Catalogue data: transcatheter aortic valves (Tables A1–A3) | 2 | done | Manufacturer not printed in A1–A3: SAPIEN → Edwards, CoreValve/Evolut → Medtronic (SME to confirm) |
| CH-86 | Catalogue data: tricuspid prostheses, transcatheter ViV/ViR (Table A8) and surgical (Table A9) | 1 | done | Found while reading the appendix |
| CH-85 | Handler: never treat Claude's own comments (posted via the product owner's account) as instructions | 0 | done | Found before the first handler run |
| CH-87 | Fix: "Report a problemon GitHub" (flex link collapsed the space) | 0 | done | Found in the CH-80 screenshots |
| CH-88 | Catalogue tables keep the source's column order when early sizes skip a column | 0 | done | Found while generating Table A4 (homograft rows) |
| CH-89 | Catalogue: entries without a manufacturer are grouped as "Other or not specified" (also used for transcatheter entries) | 0 | done | Found with Table A8 |
| CH-90 | Plan sync after the catalogue: FT-03.8 status, SME questions in issue #13 | 0 | done |  |
| CH-91 | Fix: catalogue count in the plan is 103 entries, not 129 (written without counting) | 0 | done |  |
| CH-92 | README section "Waiting on the product owner" (the status pointed to a section that did not exist) | 0 | done |  |
| CH-93 | Logo: open heart (chosen by the product owner from four heart-based options; the leaf V looked bad) | 0 | done |  |
| CH-84 | Catalogue data: transcatheter mitral (Table A6) and pulmonary prostheses (Table A7) | 1 | done | Not entered: Contegra and Medtronic conduits, Alterra and Harmony (sizes or 'No data' only); Melody → Medtronic and SAPIEN → Edwards not printed (SME to confirm) |

## Change request 2026-11-30 (SEO and analytics, decision PO-10)

The product owner asked (2026-11-30) for view counts and for search engines and AI assistants to find the site. Chosen:
index every page now (PO-10) and Cloudflare Web Analytics (already supported by TS-07.5.1; needs the token).

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-94 | Plan update and decision PO-10 (index all pages while draft); hazard H10 and go-live checklist | 0 | done |  |
| CH-95 | Indexable site: drop the site-wide `noindex` (404 stays `noindex`), `robots.txt` (all crawlers, AI crawlers included) and `sitemap.xml` with absolute URLs | 1 | done | Replaces CH-59 |
| CH-96 | Per-page metadata: canonical URL, descriptions from content (draft status and "verify against the guideline" in the text), Open Graph and Twitter tags | 1 | done |  |
| CH-97 | Structured data (JSON-LD): WebSite, MedicalWebPage with cited sources, BreadcrumbList; data blocks only, CSP unchanged | 1 | done |  |
| CH-98 | `llms.txt`: site summary, rules of use and the topic list for AI assistants | 1 | done |  |
| CH-100 | Fix SonarCloud findings introduced by CH-95/CH-96: sitemap sort with a compare function; `lang` and `<title>` in the social-preview source | 0 | done | Found in the SonarCloud check on main |
| CH-101 | SonarCloud quality gate on new code is red (since 2026-11-02): `npm ci` without `--ignore-scripts` in workflows, `npx` without a pinned version, sorts without compare (pwa, links, watch), reduce without initial value, path arguments in the watcher CLI, fixture HTML without `lang` | 1 | todo | Found 2026-11-30; check each workflow still builds with `--ignore-scripts` (esbuild, Playwright) |
| CH-102 | Redrawn algorithm flowcharts (PO-11): optional `flowchart` on `algorithm-reference` (step / decision / outcome nodes, items, detail, recommendation class, notes), graph checks (targets exist, reachable, no loops), CSS-only nested rendering (branches stack on phones, side by side when wide; rejoining paths link back), first flowchart ESC/EACTS 2025 Figure 7 (severe AS management); policy, copyright, hazard H15, content guide/model updated | 0 | done | Product-owner request 2026-12-18 |
| CH-103 | Flowcharts: aortic valve (ESC/EACTS 2025 Figures 5, 6; EACVI/ASE 2017 stress echo Figure 17) | 0 | done | ASE 2017 AR integration algorithm (Figure 25) waits for the ASE 2017 native regurgitation PDF (not in docs/resources) |
| CH-104 | Flowcharts: mitral valve (ESC/EACTS 2025 Figures 11, 13, 14) | 0 | done | Figure 12 (atrial SMR criteria) is a criteria comparison, not a decision flowchart: stays a link. ASE 2017 MR integration algorithm waits for the ASE 2017 PDF |
| CH-105 | Flowcharts: right heart and tricuspid (ESC/EACTS 2025 Figures 16, 17; ESC/ERS 2022 PH Figure 5) | 0 | done | ASE 2017 TR and PR integration algorithms wait for the ASE 2017 PDF |
| CH-106 | Flowcharts: pericardium, endocarditis, cardiomyopathy, prosthetic valves (ESC 2025 Figures 7, 12, 13; ESC 2023 IE Figures 5, 6, 10; ESC 2023 CMP Figure 12; ASE 2024 prosthetic Figures 13, 16, 21) | 0 | done | ESC 2025 Figure 4 (Lake Louise) and ESC/EACTS Figure 9 are not decision flowcharts: links. ASE 2025 LAP and HFpEF algorithms wait for the ASE 2025 diastolic PDF |
| CH-107 | Flowchart follow-ups from the first content batch: long text for `detail` and `notes` (abbreviation lists and footnotes exceed one line), content check that copies of one figure on several topics are identical | 0 | done | Found while transcribing CH-103 |
| CH-108 | Unit for yearly velocity progression (`velocity-progression`, m/s/year), needed for "Vmax progression ≥ 0.3 m/s per year" in asymptomatic severe AS (issue 14) | 0 | done | Found while applying SME issue 14 |
| CH-109 | SME answers on GitHub issues 3–14 (PO-7): errata recorded on their sources, RV EDA rows from the 2015 chamber quantification correction, prosthetic catalogue fixes (homograft columns, mitral Hancock II, Edwards Mosaic), Vmax progression row in asymptomatic severe AS, GLS note says it has no class (issue 15) | 0 | done | Issue 7: the corrected ASE 2025 right heart Table 1 (typographic errors not listed in the notice) is still needed to check its RV and RA values |
| CH-110 | Friendlier interface: pictogram per top-level category, home lead section with search, category cards with subtopic previews, phone tiles, pictogram page headers | 0 | done | Requested by the product owner 2026-12-18 |
| CH-111 | Fix red CI on `main` after CH-110: the two-column phone tiles overflowed 360 px in CI (wider Linux fonts; `1fr` columns do not shrink below a long word) | 0 | done | CH-109 failed on a format check, fixed in CH-110; CH-106 had a one-off Lighthouse score of 0.93 |
| CH-112 | Interactive decision tree for redrawn algorithms (progressive disclosure): pure path logic in `core/content/decision-path` (answers → visible path, backtracking drops downstream answers, every pathway enumerable), `DecisionTree` component (server-rendered cards, small script, whole static flowchart kept collapsed and shown without JavaScript), optional `levelOfEvidence` on flowchart boxes and branches; proof of concept ESC/EACTS 2025 Figure 11, checked against the guideline (p4673) | 0 | done | Product-owner request 2026-12-19. Other algorithms stay static until migrated (CH-113); Figure 11 prints classes only, so its levels of evidence need an SME mapping to Recommendation Table 6 before they are entered |
| CH-113 | Site-wide interactive algorithms: every redrawn flowchart (24) is an interactive decision tree (pilot allow-list removed); schema `appliesTo` / `exclusions` shown before the first question; removed cards fade out, short connectors; generated pathway inventory `docs/algorithm-paths.md` (`npm run gen:algorithm-paths`, staleness test); algorithm audit and developer guide `docs/algorithms.md`; E2E walks every algorithm, keyboard use, two trees on one page | 0 | done | Product-owner request 2026-12-19 (site-wide decision trees) |
| CH-114 | New interactive algorithms (draft, PO-3/PO-11): ASE 2025 diastolic Figure 3 (mean LAP in sinus rhythm, with exclusions) and Figure 9 (HFpEF diagnosis), replacing link-only blocks; pathway unit tests | 0 | done | Flagged for SME: Figure 3 gives no grade on the "none present" route; exclusions box ("MAC, MR, MS") vs legend wording; supplemental methods have no combining rule |
| CH-115 | New interactive algorithms (draft): ASE 2017 native regurgitation Figures 18, 25, 31, 35 (MR, AR, TR, PR integration), replacing link-only blocks; pathway unit tests | 0 | done | Flagged for SME: indeterminate box placement (offered at the first question and at quantitation); TR VC ≥0.7 vs text layer >0.7 and EROA >0.4 vs moderate 0.2–0.4; MR mild VCW ≤0.3 in the figure vs <0.3 in the text |
| CH-116 | Brand (PO-12): new mark (trileaflet aortic valve en face whose commissures form a V; navy ring, turquoise leaflets) in the header, app icon and social preview; brand tokens deep navy #0A2745 and muted turquoise #4FB7AE (accent, focus, soft backgrounds, navy-based dark theme, manifest and theme colours); E2E for logo colours, dark-mode ring, icon and manifest | 0 | done | Product-owner request 2026-12-20 with the brand sheet; turquoise is never text on light backgrounds (2.4:1) |
| CH-99 | Runbook: Cloudflare Web Analytics and search-engine registration (Google Search Console, Bing Webmaster Tools) | 0 | done | Doing the steps needs the product owner (token, DNS verification) |

## Pre-launch audit 2026-12-20 (build 4359f82)

The product owner supplied an external pre-launch audit ([verbatim](safety/audit-2026-12-20.md),
[disposition](safety/audit-2026-12-20-disposition.md)). Restore point before the fixes: commit `4359f82`, tag
`audit-baseline-2026-12-20` (to be pushed from a local clone; the cloud session may not push tags).

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-117 | Flowchart branch conditions and safe stops: optional `onlyIf` on a branch (offered only when an earlier question was answered with a given label), `stop: true` outcome ("No conclusion from Valvia", warning styling); walk, backtracking and pathway enumeration honour conditions; graph checks for conditions, dead ends and branches never offered; overview labels the restriction; inventory marks safe stops | 0 | done | Shared cause of audit 01–05 |
| CH-118 | Audit 01: severe AS (ESC/EACTS 2025 Figure 7), surveillance after Heart Team only for asymptomatic patients | 0 | done | Restriction already in the source (dashed branch) and the topic note; now enforced with `onlyIf` |
| CH-119 | Audit 02: tamponade (ESC 2025 Figure 12), stability gate before the delay route; the 6-point boundary withheld | 0 | done | Clinical editor questions Q1–Q2 in the disposition |
| CH-120 | Audit 03: primary MR (ESC/EACTS 2025 Figure 11), three-marker route needs low risk and likely durable repair | 0 | done | Clinical editor question Q3; conditions from Recommendation Table 6 already transcribed on the page |
| CH-121 | Audit 04: AR (ESC/EACTS 2025 Figure 5), low-risk check before Class IIb on the second LV route | 0 | done | Clinical editor question Q4 |
| CH-122 | Audit 05: HFpEF (ASE 2025 Figure 9), inconclusive exercise study | 0 | done | From the text p. 566 and p. 556 (PDF read in the session); clinical editor question Q5 |
| CH-123 | Audit 06: directional thresholds keep their operator in the main display; scan of "printed as" notes | 0 | done | Five values; operators taken from the caveats already transcribed from the sources |
| CH-124 | Audit 07, 11, 13, 15: boundary and scope caveats where the reader acts | 0 | done | Clinical editor questions Q6–Q9; audit 09 moved to CH-125 (same flowchart as 08) |
| CH-125 | Audit 08 and 09: prosthetic AVR tree, safe stops for discordant, boundary or unavailable values; one ratio label; indexed EOA note defers to Table 7 (BMI) | 0 | done | ASE 2024 PDF read in the session (Table 7 p. 20, Figure 13 legend); clinical editor question Q10 |
| CH-126 | Audit 10: caution on inverted PG/MG catalogue rows and a build warning | 0 | done | Rule blocks the build unless the row is flagged; clinical editor question Q11 |
| CH-127 | Audit 12: society and year in search results | 0 | done | |
| CH-128 | Audit 14: endocarditis imaging indications as independent questions | 0 | done | Clinical editor question Q12 |
| CH-129 | Audit 16: society filter hides whole source blocks (notes, algorithms) | 0 | done | |
| CH-130 | Audit 17: "Covered under" pages always show a destination or a coverage statement | 0 | done | |
| CH-131 | Audit 18: deep link into another category offers "Show … values" | 0 | done | Recent items and search results not yet marked with their category |
| CH-132 | Audit 19: stress threshold table with Context, Measurement, Criterion, Interpretation | 0 | done | |
| CH-133 | Audit 20: size-aware model search with a row anchor | 0 | done | |
| CH-134 | Audit 21: draft label on every recommendation class; release-manifest proposal (PO-12) | 0 | done | Gating itself awaits product-owner decision PO-12 |
| CH-135 | Consolidated December 22 audit and outstanding follow-up, IE pathway and supplemental prosthetic catalogue | 0 | done | Draft deployment authorised by product owner; clinical review and PO-12 pending |
| CH-136 | Resolve outstanding SME GitHub instructions, preserving source provenance and review status per revision | 0 | done | Engineering fixes and eligible clinical review labels; renewed SME review still required on amended topics |
| CH-137 | Pre-MVP audit 9094d89: safety gates, caveats, comparison/provenance, cache update and regression testing | 0 | done | Engineering changes only; clinical adjudication remains pending |
| CH-138 | Clinical re-audit f89bc68: B01–B19, source-boundary and unique-anchor safeguards | 0 | done | Engineering draft; independent clinical review remains pending |

## Go-live follow-ups (found in TS-08.8)

| Key | Summary | SP | Status | Notes |
|---|---|---|---|---|
| CH-59 | Search-engine indexing: `noindex` only on draft topics and pages that list them; published topics indexable; sitemap | 1 | done | Superseded by PO-10: every page indexable now (CH-95) |
| CH-68 | Keep locally supplied source PDFs (`docs/resources/`) out of Git | 0 | done | 56 PDFs supplied 2026-11-09 for the content seed; copyrighted |
| CH-69 | Windows local setup: `.gitattributes` with `eol=lf` (CRLF checkouts fail Prettier), npm scripts without `>/dev/null` (cmd.exe), E2E web-server notes | 1 | todo | Found 2026-11-09; worked around locally (autocrlf false, bash as npm script shell) |
| CH-70 | Invasive-modality decision for haemodynamic thresholds (mPAP, PAWP, PVR) | 1 | todo | Found 2026-11-10 while seeding ESC/ERS 2022 PH; the mm/mmHg coupling unit is done in CH-58; TAPSE/sPAP <0.55 (ESC/ERS 2022) can now be entered via a content PR |
| CH-71 | Population qualifier for first-degree relatives (screening thresholds), so index-patient and relative thresholds are not grouped as one discrepancy | 1 | todo | Found 2026-11-10: HCM 15 mm vs 13 mm (relatives) from ASE 2022 and ESC 2023; ESC values kept as a note |

## Push log

One row per push (newest last). Content PRs are logged when opened and when merged.

| Date | Task | Summary | Commit / PR |
|---|---|---|---|
| 2026-11-02 | TS-01.2.2 | Add `CLAUDE.md` (workflow, TDD, coverage, docs, README and plan rules, architecture, content rules); README; task plan; architecture overview; product docs imported | `TS-01.2.2: add CLAUDE.md engineering guidelines` |
| 2026-11-02 | TS-01.1.1 | ADR 0001: Astro 7 static output; logic framework-free in /core; ADR index and template | `TS-01.1.1: ADR 0001 static site generator (Astro)` |
| 2026-11-02 | TS-01.1.2 | ADR 0002: gh-pages branch deploy with PR previews, env-driven base path, meta CSP without inline scripts, static redirect pages | `TS-01.1.2: ADR 0002 hosting on GitHub Pages` |
| 2026-11-02 | TS-01.1.3 | ADR 0003: YAML one entity per file, JSON Schema source of truth, generated types, shared loader with line-precise errors | `TS-01.1.3: ADR 0003 content as code` |
| 2026-11-02 | TS-01.1.4 | ADR 0004: Pagefind post-build index with synonyms, own search UI, offline precache; CSP allows wasm | `TS-01.1.4: ADR 0004 client-side search (Pagefind)` |
| 2026-11-02 | TS-01.2.1 | Folders site/core/content/schema/pipeline with READMEs; package.json, .nvmrc, .gitignore, .editorconfig; Astro 7 config (env base path, no inlining) and placeholder home page | `TS-01.2.1: repository structure and Astro skeleton` |
| 2026-11-02 | TS-01.2.3 | TypeScript 6 strictest, ESLint 10 flat config (typescript-eslint strict type-checked, astro plugin), Prettier with astro plugin; lint/typecheck/format scripts | `TS-01.2.3: TypeScript strictest, ESLint and Prettier` |
| 2026-11-02 | CH-1 | Vitest 5 with v8 coverage gates (80 % global, 100 % safety-critical globs, verified to fail), Playwright 1.63 (360 px + desktop) smoke tests, npm run verify, base-path helper built test-first, testing guide | `CH-1: test tooling with coverage gates and verify script` |
| 2026-11-02 | TS-01.3.1 | CI workflow on push to main and PRs: format, lint, typecheck, unit tests with coverage, build, Playwright E2E, artefacts; CI/CD doc | `TS-01.3.1: CI workflow` |
| 2026-11-02 | CH-2 | Offline internal link checker (Markdown links + GitHub heading anchors; built pages under base path, files and ids), GitHub annotations, in verify and CI | `CH-2: internal link checker for docs and built site` |
| 2026-11-02 | TS-01.3.2 | Deploy job after green verify on main: site artefact to gh-pages root (keeps pr-preview/), env-driven base via repo variables, .nojekyll, 404 page, E2E hosting tests | `TS-01.3.2: deploy to GitHub Pages from CI` |
| 2026-11-02 | CH-3 | Format 404 page; verify green | `CH-3: format 404 page` |
| 2026-11-02 | TS-02.1.1 | Topic node JSON Schema + shared defs; core/content validator (YAML positions, readable Ajv messages incl. anyOf, file name = id, all errors); content model reference doc | `TS-02.1.1: topic node schema and file validator` |
| 2026-11-02 | CH-4 | json-schema-to-typescript generator (gen:types), committed schema/generated/topic.ts, staleness test, schema change procedure | `CH-4: generate TypeScript types from JSON Schema` |
| 2026-11-02 | TS-02.3.1 | Source schema (issuers, type, year, DOI, https URL, status, supersededBy, citedBy) + registry rules: allowlist, F3 warning, cited z-score datasets, supersession integrity and cycles (100 % coverage) | `TS-02.3.1: source schema and registry rules` |
| 2026-11-02 | TS-02.3.2 | Citation definition (source id + locator with ≥ 1 of table/figure/section/page, text-only locators), validateDefinition for shared definitions, readable minProperties message | `TS-02.3.2: per-value citation locator` |
| 2026-11-02 | CH-5 | ADR 0005: GitHub Actions Pages deploy (upload-pages-artifact + deploy-pages), no gh-pages branch, TS-01.3.3 dropped, PR builds attach site artifact, .nojekyll removed; docs updated | `CH-5: deploy via GitHub Actions Pages, drop gh-pages and previews` |
| 2026-11-02 | TS-02.2.1 | Parameter schema (name, abbreviation, quantity, display unit, modalities, synonyms, method) + shared modality/unit/quantity definitions | `TS-02.2.1: parameter schema` |
| 2026-11-02 | TS-02.2.7 | Unit layer: house unit per quantity, exact decimal-shift conversions, original-on-tap display model, parameter unit rule; exhaustive round-trip tests; docs/units.md | `TS-02.2.7: unit layer with exact conversions` |
| 2026-11-02 | TS-02.2.5 | populationQualifiers definition: mandatory ageGroup (adult|paediatric), sex, age band (days/months/years), BSA band, rhythm, z-score dataset reference; readable 'at least one of' messages | `TS-02.2.5: population qualifiers incl. paediatric` |
| 2026-11-02 | TS-02.2.2 | Value definition: parameter, context, grade (required for grading/feasibility), operator with value or min/max (mutually exclusive), unit as published, population, caveats, citation | `TS-02.2.2: value schema` |
| 2026-11-02 | TS-02.2.6 | Mandatory value-level modality (Echo/CT/CMR) + rule: value modality must be one of the parameter's modalities | `TS-02.2.6: value-level modality` |
| 2026-11-02 | TS-02.2.3 | Block types (grading table, normal-range table, threshold list, criteria checklist, note, algorithm reference) with type/tag fit, discriminator-selected errors; topic.blocks | `TS-02.2.3: content block types` |
| 2026-11-02 | TS-02.2.4 | Plausibility rules per topic: unit vs quantity, modality, non-negative sizes, ordered ranges, known grades, monotonic thresholds across grades (converted units, grouped by parameter/population/modality/source); generated types done in CH-4 | `TS-02.2.4: plausibility checks` |
| 2026-11-02 | CH-7 | Prettier, lint and type fixes in topic-rules tests; TS-02.2.4 plan row and log entry restored | `CH-7: fix formatting, lint, types and plan entry from TS-02.2.4` |
| 2026-11-02 | CH-6 | Content loader (published number text, invalid-file aware), cross-file integrity (tree, cycles, sibling/former slugs, leaf-only blocks, block ids, parameter/source/z-score references), registry/unit/plausibility rules mapped to file positions; validate:content CLI with GitHub annotations in verify and CI | `CH-6: content loader and validate:content` |
| 2026-11-02 | TS-02.4.1 | Discrepancy detection across topics for current sources (display-unit comparison, operator and range aware, key-order-insensitive populations), value formatter, loaded-value walker; listed by validate:content | `TS-02.4.1: build-time discrepancy detection` |
| 2026-11-02 | CH-8 | Decision log docs/decisions (PO-1..PO-3); CLAUDE.md §3.3 initial content seed rules: direct to main, status draft, site label, values only from documents read in session | `CH-8: decision log and initial content seed rules` |
| 2026-11-02 | TS-02.1.2 | Taxonomy v0.3 encoded as 164 topic files (stable curated ids for ambiguous/long nodes, short-title slugs, ref, order, population, wave, seeAlso cross-links, status draft); validate:content clean | `TS-02.1.2: encode taxonomy tree as topic files` |
| 2026-11-02 | TS-02.3.3 | Source registry seeded with 29 Appendix A documents from PubMed records (title, journal, DOI, year, issuers, type, status; ASE/EACVI 2016 diastolic superseded by ASE 2025); source titles allow 600 chars | `TS-02.3.3: seed source registry from PubMed records` |
| 2026-11-02 | FT-03.4 | Primary MR severity grading (3.2.1.2) from ASE 2017 Table 8 / Figure 18: 6 parameters, quantitative (EROA, RVol, RF) and semiquantitative (VCW, PISA radius, E velocity) grading, specific criteria, method note, algorithm link; draft | `FT-03.4: primary MR severity grading from ASE 2017` |
| 2026-11-02 | TS-04.1.2 | Design tokens (light/dark, AA contrast), system fonts, base layout (header wordmark + mark, skip link, footer disclaimer), review banner (PO-3), meta CSP without inline assets, noindex while draft; axe WCAG 2.2 AA E2E in both themes | `TS-04.1.2: design tokens, base layout and review banner` |
| 2026-11-02 | TS-04.2.2 | Navigation module (order, visibility = content in subtree, slug URLs, ancestors, leaf counts) + one static page per visible topic with breadcrumbs and 44 px topic list; build fails on content errors; E2E incl. axe | `TS-04.2.2: drill-down pages with breadcrumbs` |
| 2026-11-02 | TS-04.2.1 | Home: intro, responsive card grid of root categories with content (topic counts), 'In preparation' list of empty categories without links; axe-clean | `TS-04.2.1: home with root categories` |
| 2026-11-02 | TS-04.3.1 | Grading table model (parameter rows × grade columns, display units, original kept) and component: sticky first column, own scroll region at 360 px, unit in row header, abbr with full name; leaf blocks rendered as anchored sections | `TS-04.3.1: responsive grading table` |
| 2026-11-02 | TS-04.3.6 | Caveats rendered as numbered footnotes per table (shared numbers for identical text), superscript links from values to the notes list | `TS-04.3.6: caveats and footnotes` |
| 2026-11-02 | TS-04.3.2 | Criteria checklist (feasibility badges = text + symbol, nested values formatted), note paragraphs, algorithm references linking to the source with locator (FT-04.3) | `TS-04.3.2: criteria checklist, notes and algorithm links` |
| 2026-11-02 | TS-04.3.3 | Per-block source chips (society badge text + short title + locators; full citation, journal, year, DOI on tap) and original-value popovers on converted values, both no-JS details; WCAG 2.2 target sizes | `TS-04.3.3: source chips and original-unit popovers` |
| 2026-11-02 | FT-03.3 | AR severity grading (3.1.2.1) from ASE 2017 Table 11 / Figure 25: quantitative grades I–IV (RVol, RF, EROA), central jet ratios, VCW and PHT, integration note, algorithm link; 3 new parameters; E2E tests made independent of content counts | `FT-03.3: aortic regurgitation severity grading from ASE 2017` |
| 2026-11-02 | FT-03.5 | TR severity grading (3.3.2) from ASE 2017 Table 14 / Figure 31: EROA, RVol, VCW, PISA radius, jet area, 3D VCA, IVC diameter, tricuspid E; 4 new parameters | `FT-03.5: tricuspid regurgitation severity grading from ASE 2017` |
| 2026-11-02 | FT-03.5 | PR grading (3.4.2) from ASE 2017 Table 16 / Figure 35: RF, jet width/annulus, PR index, deceleration time, PHT; 3 new parameters | `FT-03.5: pulmonary regurgitation grading from ASE 2017` |
| 2026-11-02 | TS-04.4.1 | Pagefind post-build index of leaf pages with weighted synonyms, parameter names and abbreviations; html data-base for the client; E2E queries EROA, pressure half-time, PISA | `TS-04.4.1: Pagefind search index with synonyms` |
| 2026-11-02 | CH-9 | 19 leaf titles prefixed with their parent context (e.g. 'Aortic regurgitation: severity grading'); truncated HCM title fixed; ids and slugs unchanged | `CH-9: contextual leaf titles` |
| 2026-11-02 | TS-04.4.2 | Instant search box on home (debounced, lazy-loads Pagefind, top 10 results with breadcrumb context, live result count, Enter safe, no-JS notice); CSP-clean bundled script | `TS-04.4.2: instant search UI` |
| 2026-11-02 | CH-10 | Population labels; grading rows per parameter + population; normal-range tables with population columns; threshold lists; shared ValueTable/ValueText/Footnotes components | `CH-10: population-aware tables, normal ranges and threshold lists` |
| 2026-11-02 | FT-03.1 | LV dimensions & volumes (1.1.1) normal ranges by sex from ASE/EACVI 2015 Table 2; chamber parameter catalogue (LV, LA, RV) added | `FT-03.1: LV dimensions and volumes (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.1 | LV global systolic function (1.1.3): sex-specific LVEF grading (normal, mildly, moderately, severely abnormal) from ASE/EACVI 2015 Table 4 + method note | `FT-03.1: LVEF grading by sex (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.1 | Left atrium (1.2): maximum LA volume index grading (normal 16–34, mildly 35–41, moderately 42–48, severely >48 mL/m²) from ASE/EACVI 2015 Table 4 | `FT-03.1: LA volume index grading (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.1 | LV wall thickness, mass & geometry (1.1.2): linear and 2D normal ranges by sex (LV mass, index, RWT, septal and posterior wall) from ASE/EACVI 2015 Table 6 + geometry note | `FT-03.1: LV mass, wall thickness and geometry (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.1 | RV dimensions (1.3.1): normal ranges for RV diameters, RVOT, wall thickness and sex-specific indexed EDA/EDV/ESV from ASE/EACVI 2015 Table 8 | `FT-03.1: RV dimensions (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.1 | RV systolic function (1.3.2): abnormality thresholds for TAPSE, S′ (PW and colour DTI), FAC, free-wall strain, 3D RVEF, MPI from ASE/EACVI 2015 Table 10 | `FT-03.1: RV systolic function thresholds (ASE/EACVI 2015)` |
| 2026-11-02 | FT-03.3 | AS severity grading (3.1.1.1) from EACVI/ASE 2017 Table 3: Vmax, mean gradient, AVA, indexed AVA, velocity ratio (sclerosis/mild/moderate/severe) + integration note; registry entry switched to the JASE publication read | `FT-03.3: aortic stenosis severity grading (EACVI/ASE 2017)` |
| 2026-11-04 | CH-11 | Optional minExclusive/maxExclusive on ranges; shared valueText formatter renders '> 5.8 to ≤ 6.3' (or 'a–b' when inclusive); tables, originals and discrepancy signatures respect inclusivity | `CH-11: exclusive range bounds` |
| 2026-11-04 | FT-03.9 | Right heart reference limits and mild/moderate/severe grading from ASE 2025 Table 1: RA size (1.4), RV size incl. PA diameter (1.3.1), RV systolic function (1.3.2), haemodynamics TRV/RVSP/RAP/RVOT AccT (5.4); 21 new parameters | `FT-03.9: right heart grading from ASE 2025` |
| 2026-11-04 | FT-03.2 | Diastolic function from ASE 2025: normal ranges by age (2.1, Table 5) for E, A, E/A, e′, E/e′, LAVi, TRV, LARS; dysfunction criteria (2.2, Figure 2/key points) with LAP algorithm link; 9 new parameters | `FT-03.2: diastolic normal ranges and dysfunction criteria (ASE 2025)` |
| 2026-11-04 | FT-03.7 | Prosthetic aortic valve (4.2) from ASE 2024: obstruction grading (Table 5, all valves + SAVR), PPM by indexed EOA and BMI (Table 7), regurgitation incl. paravalvular extent (Table 8), algorithm link; 4 new parameters | `FT-03.7: prosthetic aortic valve grading (ASE 2024)` |
| 2026-11-04 | CH-12 | Discrepancy groups now include the topic: the same parameter has condition-specific thresholds (VC width in MR vs TR vs prosthetic AR were false positives) | `CH-12: compare discrepancies within a topic only` |
| 2026-11-04 | FT-03.7 | Prosthetic mitral valve (4.3) from ASE 2024: obstruction (Table 11), regurgitation (Table 13), PPM by indexed EOA and BMI (Table 7); 4 new parameters | `FT-03.7: prosthetic mitral valve grading (ASE 2024)` |
| 2026-11-04 | FT-03.7 | Prosthetic tricuspid & pulmonary valves (4.4) from ASE 2024: pulmonary stenosis by valve type (Table 15), prosthetic PR incl. CMR RF (Table 16, p. 36), tricuspid stenosis by valve type (Table 19), TR after TVR/repair (Table 21); 5 new parameters | `FT-03.7: prosthetic tricuspid and pulmonary valves (ASE 2024)` |
| 2026-11-04 | CH-13 | E2E tests served by tests/e2e/static-server.ts (base path, directory index, 404.html with status 404) instead of astro preview, which detached into the background locally | `CH-13: own static server for E2E tests` |
| 2026-11-04 | TS-04.7.3 | CT/CMR values carry a text badge with an accessible description in tables and threshold lists; echo is the unbadged default | `TS-04.7.3: modality badges for CT and CMR values` |
| 2026-11-04 | TS-04.2.3 | 'On this page' jump menu on leaves with several blocks; readable default headings per block type; stable block anchors | `TS-04.2.3: jump menu and block headings` |
| 2026-11-04 | TS-04.5.2 | Per-leaf review status badge (draft / in review / last reviewed date), optional lastReviewed topic field, content version (env/commit) and build date in the footer | `TS-04.5.2: review status and content version` |
| 2026-11-04 | TS-02.4.2 | History logic: withoutHistory removes superseded/withdrawn-source values from blocks; previousRecommendations lists them with year, status and current successor (cycle-safe chain); 100 % coverage | `TS-02.4.2: supersession history logic` |
| 2026-11-04 | TS-04.7.2 | Leaf view model (current values vs previous recommendations per block, gap flag); collapsed 'Previous recommendations' section with source, year and current successor; 'No current society-endorsed value' gap message | `TS-04.7.2: previous recommendations view` |
| 2026-11-04 | CH-14 | New quantity velocity-time-integral (unit cm, displayed in cm, never converted to mm) | `CH-14: velocity-time integral quantity` |
| 2026-11-04 | FT-03.5 | EAE/ASE 2009 valve stenosis (registered, PMID 19130998): tricuspid stenosis criteria (3.3.5, Table 10), pulmonary stenosis grading (3.4.1, Table 11), Wilkins score for PMC suitability (3.2.2.2, Table 5); MS classification deliberately not used (ASE note) | `FT-03.5: tricuspid/pulmonary stenosis and Wilkins score (EAE/ASE 2009)` |
| 2026-11-04 | FT-03.1 | Strain from ASE/EACVI 2025 consensus: LV GLS normal/borderline/abnormal, RV free-wall strain LLN by sex, LA reservoir strain limits (1.7, p. 995/1007); relative GLS decline >12% in cardio-oncology (11.2, p. 1000); 2 new parameters | `FT-03.1: myocardial strain and CTRCD surveillance (ASE 2025 strain)` |
| 2026-11-04 | FT-03.10 | HCM from ASE 2022 (registered, PMID 35659037): diagnostic wall thickness (6.2.1), LVOT/midventricular obstruction + provocation note (6.2.2), SCD imaging risk markers incl. CMR LGE (6.2.3), gradient threshold for septal reduction (6.2.4); 4 new parameters | `FT-03.10: hypertrophic cardiomyopathy imaging thresholds (ASE 2022)` |
| 2026-11-04 | FT-03.11 | Pericardial disease from ASE 2013 (registered, PMID 23998693): effusion size grading (7.1), tamponade respiratory variation + Table 6 signs (7.2), constriction findings incl. CT pericardial thickness and differentiation note (7.3); 6 new parameters | `FT-03.11: pericardial effusion, tamponade and constriction (ASE 2013)` |
| 2026-11-04 | TS-05.3.1 | Web app manifest endpoint (name/short_name Valvia, start_url and scope follow the base path, standalone, theme colours) and SVG icon (any + maskable) linked from every page | `TS-05.3.1: web app manifest and icon` |
| 2026-11-04 | TS-05.3.2 | Generated service worker precaching all pages, assets and Pagefind index (content-hash version, old caches removed, pages network-first, assets cache-first); registration script; offline E2E (pages + search in airplane mode) | `TS-05.3.2: service worker for offline use` |
| 2026-11-04 | TS-05.3.3 | 'New content available' status bar when an updated worker waits; Refresh activates it and reloads; no reload on first install (fixes a mid-test reload found by E2E) | `TS-05.3.3: update prompt for new content` |
| 2026-11-04 | TS-05.3.4 | Offline indicator ('Offline: showing saved content.') driven by navigator.onLine and online/offline events | `TS-05.3.4: offline indicator` |
| 2026-11-04 | TS-07.1.2 | About page: intended use (reference aid, not a medical device, no patient calculation), disclaimer incl. draft status, source policy, how values are shown, report-a-problem link; linked from every footer | `TS-07.1.2: intended use and disclaimer page` |
| 2026-11-04 | TS-03.0.2 | Content status page: per root category wave, topics with content / total leaves, draft / in review / reviewed counts, totals; linked from the footer | `TS-03.0.2: content status page` |
| 2026-11-04 | TS-01.2.5 | Content PR template: clinical change summary table, sources and acquisition, SME reviewer checklist (values, population, units, modality, discrepancies, history, locators), checks | `TS-01.2.5: content PR template with reviewer checklist` |
| 2026-11-04 | TS-01.2.4 | renovate.json: weekly schedule, auto-merge patch/minor/pin/digest on green CI, majors manual, Playwright pinned, ESLint group; setup steps in CI/CD doc | `TS-01.2.4: Renovate configuration` |
| 2026-11-04 | TS-03.0.1 | Content guide: workflow diagram (seed vs PR), source rules, table-reading pitfalls learned (image tables, lost signs, exclusive bounds, strata, magnitudes), leaf template, pre-push checks | `TS-03.0.1: content guide` |
| 2026-11-04 | TS-05.2.1 | Lighthouse CI on home + two leaves (mobile): performance ≥ 0.95, CLS ≤ 0.1, JS ≤ 50 KB blocking; LCP ≤ 1.5 s warning pending CH-15; CI step + report artefact | `TS-05.2.1: Lighthouse budgets in CI` |
| 2026-11-04 | CH-15 | Stylesheet inlined (Astro inlineStylesheets always) with per-page SHA-256 hashes added to CSP style-src by pipeline/csp; LCP ≤ 1.5 s now a blocking Lighthouse assertion; CSP E2E checks hashes | `CH-15: inline critical CSS with CSP hashes` |
| 2026-11-04 | TS-04.7.1 | Adults/Children switch in the header (aria-pressed, persisted in localStorage with try/catch); values, sections and topic links tagged by population and hidden by CSS; notice when a page has no values for the chosen population | `TS-04.7.1: adult/paediatric switch` |
| 2026-11-04 | CH-16 | lint runs astro sync first so import.meta.env types exist in CI; local gate now deletes .astro/ and dist/ before verify | `CH-16: generate Astro types before lint (CI red since TS-05.3.1)` |
| 2026-11-04 | TS-04.3.5 | Society filter (All / ESC/EACVI / ASE) on leaf pages, persisted on the device with try/catch; values tagged with society groups from source issuers (joint documents count for both) | `TS-04.3.5: society filter` |
| 2026-11-04 | TS-04.3.4 | Leaf view maps values to topic discrepancies: ≠ marker (text + screen-reader label) on differing values and a 'Differs between sources' side-by-side panel per block; no value preferred | `TS-04.3.4: discrepancy marker and side-by-side comparison` |
| 2026-11-04 | TS-02.1.3 | Redirects for renamed slugs: core/navigation/redirects computes old→new URLs for visible nodes and descendants; post-build step writes meta-refresh pages (canonical, noindex, strict CSP, visible link) | `TS-02.1.3: static redirects for renamed slugs` |
| 2026-11-09 | CH-17 | Record PO-4 (units as published), PO-5 (Adults/Children/TEE/Stress echo categories), PO-6 (mild/moderate/severe abnormality grades) and plan CH-18 to CH-29; TS-08.2 domain note | `CH-17: plan units as published, TEE and stress categories, grades` |
| 2026-11-09 | TS-07.5.1 | Opt-in cookieless analytics (GoatCounter or Cloudflare via repository variable; validated, CSP admits only its origins; CSP moved to core/site/analytics.ts) and privacy page linked from every footer; E2E for link, no third-party script/cookies by default, axe | `TS-07.5.1: opt-in cookieless analytics and privacy notice` |
| 2026-11-09 | CH-18 | Values shown with the number and unit printed in the guideline (PO-4): no display conversion or original popover; parameters published in two units get one row per unit; core/units converts only for comparisons (discrepancies, plausibility); docs, schema descriptions, about page, E2E | `CH-18: show values in the units printed in the guidelines` |
| 2026-11-09 | CH-19 | Optional value field technique (TTE default, TEE, stress; TEE/stress only with modality Echo) in schema and generated types; discrepancies never compare across techniques; content-model docs | `CH-19: value-level technique (TTE, TEE, stress)` |
| 2026-11-09 | CH-20 | Header switch Adults · Children · TEE · Stress echo (PO-5) replaces Adults/Children: values, sections, topic lists and category cards (with per-category counts) follow the chosen category; per-category notices on leaf and home pages; choice stored on the device (old paediatric choice honoured); core/population/category.ts at 100 %; E2E incl. 360 px and axe | `CH-20: category switch Adults, Children, TEE, Stress echo` |
| 2026-11-09 | CH-21 | Taxonomy section 16 TEE (top-level node + 6 leaves: LAA, interatrial septum, aortic atheroma, residual regurgitation after transcatheter interventions, TEE guidance, structural screening) with cross-links; draft, hidden until populated; status E2E no longer hard-codes the root count | `CH-21: add the TEE branch to the taxonomy` |
| 2026-11-09 | CH-22 | Abnormality grades (normal, mildly, moderately, severely abnormal) by sex from ASE/EACVI 2015 Supplemental Table 3 (p. 39.e8): LV diameters, indexed diameters, volumes, indexed volumes; wall thickness and LV mass (linear and 2D); new parameters lvedd-index, lvesd-index | `CH-22: add LV size and mass severity partitions (ASE/EACVI 2015)` |
| 2026-11-09 | CH-23 | Audit of all seeded sources for published mild/moderate/severe grades: right heart 2025 Table 1, prosthetic 2024 Tables 8/13/16/21, native regurgitation 2017 and stenosis tables already entered; strain, HCM, pericardial and diastolic documents publish none; RV diastolic rows of right heart Table 1 not entered (conflict with Table 6), SME question F7; F4 resolved by PO-4 | `CH-23: audit severity grades; flag RV diastolic grading for the SME` |
| 2026-11-09 | CH-24 | Stress echo in ischaemic heart disease (ASE 2020, technique: stress): wall motion scoring by systolic thickening, WMSI note, scar criterion (≤ 6 mm), adequate stress (85% APMHR, 80% workload), risk by peak WMSI and RV WMSI, viability (contractile reserve in 4–5 segments); 7 parameters; E2E for the Stress echo category | `CH-24: stress echo in ischaemic heart disease (ASE 2020)` |
| 2026-11-09 | CH-25 | Stress echo in non-ischaemic heart disease (EACVI/ASE 2017 JASE, technique: stress): low-flow AS (flow reserve, true vs pseudo-severe, projected AVA note, Figure 17 link), valvular cut-offs (Table 2), diastolic stress test (normal/abnormal, SPAP limits, adverse markers), new leaf 9.6 cardiomyopathies/HF (LVOT, ΔWMSI, ΔLVEF, B-lines, CFR); source re-registered as the JASE 2017 publication; 10 parameters | `CH-25: stress echo in non-ischaemic heart disease (EACVI/ASE 2017)` |
| 2026-11-09 | CH-26 | TEE content from ASE 2016 cardiac source of embolism (technique: TEE): LAA peak flow velocity ≤ 27 cm/s + assessment note; aortic plaque ≥ 4 mm + views note; atrial septal aneurysm excursion ≥ 15 mm and large shunt > 20 bubbles; source registered from PubMed; 4 parameters; E2E for the TEE category | `CH-26: TEE values for cardiac sources of embolism (ASE 2016)` |
| 2026-11-09 | CH-27 | TEE content for transcatheter mitral interventions (technique: TEE): ASE 2026 M-TEER (anatomic suitability grades for MVA, gradient, posterior leaflet length; qualitative suitability checklist; morphology by MR mechanism; before/after deployment targets; leaflet length by device; additional-device note) and ASE 2019 Table 5 (VCW ≥ 0.7 cm, qualitative residual MR signs); 2 sources from PubMed; 6 parameters | `CH-27: TEE values for M-TEER and residual MR (ASE 2026, ASE 2019)` |
| 2026-11-09 | CH-28 | TEE screening before structural interventions (ASE 2022, technique: TEE): mitral prolapse ≥ 2 mm, aortic arch end-diastolic reversal > 20 cm/s, Ebstein > 8 mm/m², ASD rim < 5 mm; septal evaluation note; source from PubMed; 4 parameters | `CH-28: TEE screening criteria before structural interventions (ASE 2022)` |
| 2026-11-09 | CH-29 | Custom domain checklist for valvia-echo.se in docs/ci-cd.md: GitHub domain verification, Loopia DNS records (verified live), Pages custom domain + HTTPS, VALVIA_SITE/VALVIA_BASE variables, checks; diagram | `CH-29: document the valvia-echo.se custom domain setup` |
| 2026-11-09 | CH-30 | Discrepancy separation test now changes the published text that is compared, with a control case and one case per field (population, sex, grade, context, modality); mutation check: dropping modality from the grouping key now fails the test | `CH-30: make the discrepancy separation test meaningful` |
| 2026-11-09 | CH-31 | E2E (manifest, icon, search URL) and Lighthouse URLs derive the base path from VALVIA_BASE instead of hard-coding /valvia/; CI was red once VALVIA_BASE=/ was set for valvia-echo.se. Verified: 112 E2E pass and Lighthouse budgets pass with VALVIA_BASE=/; default base still verified | `CH-31: derive the base path in E2E and Lighthouse from VALVIA_BASE` |
| 2026-11-10 | CH-32 | Plan the 2026-11-10 content batch: 11 ASE documents (RHD, neonatal, paediatric oncology, thoracic aorta, rTOF, TGA, ASD/PFO, adult cancer therapy, hypertension, LVAD, athletes), Children first | `CH-32: plan the next content batch (Children first)` |
| 2026-11-10 | CH-33 | Rheumatic heart disease (ASE 2023): MS severity Table 1 (MVA, PHT, mean gradient, SPAP) in the rheumatic MS leaf; new leaf 3.7 with carditis criteria (MR/AR > 3 m/s) and pathological MR (jet ≥ 2 cm, ≥ 3 m/s) for adults and children, children's trace-regurgitation note, morphology note; first Children values; E2E for the Children category | `CH-33: rheumatic heart disease criteria and MS grading (ASE 2023)` |
| 2026-11-10 | CH-34 | Targeted neonatal echocardiography (ASE 2024): new leaf 15.6 with neonatal normal values from Table 3 (LVEF, FS, LA/Ao, RV FAC, systolic EI, RVET/PAAT, PAAT/RVET, branch PA diastolic velocity), GA-dependent note, suprasystemic PAP (≥ 60% right-to-left ductal flow) and pulmonary vein velocity > 1.0 m/s; 9 parameters; taxonomy doc lists 3.7 and 15.6 | `CH-34: neonatal normal values and haemodynamics (ASE 2024 TNE)` |
| 2026-11-10 | CH-35 | Paediatric cancer surveillance (ASE 2023): children's LVEF (≥ 55 / 50–54 / < 50%) and GLS (≤ −18 / −17 to −16 / > −16%) grading with follow-up caveats in the CTRCD leaf, EF-not-FS note, LA volume index < 34 mL/m² for children after anthracyclines; both leaves now population both | `CH-35: children's LV function grading in cancer surveillance (ASE 2023)` |
| 2026-11-10 | CH-36 | Thoracic aorta (ASE/EACVI 2015): aortic root ULN by sex and age band (Tables 1–2, BSA 2.0/1.7 m² with the published adjustment as caveat), CT/MRI upper limits (badged), age/sex/athlete note; atheroma severity grading (Table 26) with complex-atheroma note; 6 parameters | `CH-36: normal aortic dimensions and atheroma grading (ASE/EACVI 2015)` |
| 2026-11-10 | CH-37 | Repaired tetralogy of Fallot (ASE 2014): RVOT obstruction grading (velocity/gradient), Doppler predictors of severe/significant PR (jet ≥ 50% annulus, ratio > 0.7, PR index < 0.77, PHT < 100 ms) for adults and children, free-PR note, CMR surveillance triggers (RV EDVi ≥ 150, increase > 25 mL/m², RV EF ≤ 48% or ≥ 6% fall, badged CMR) and interval note; 4 parameters | `CH-37: repaired tetralogy of Fallot criteria (ASE 2014)` |
| 2026-11-10 | CH-38 | Transposition of the great arteries (ASE 2016): branch PA peak velocity < 2 m/s after the arterial switch, systemic RV after the atrial switch (FAC < 33% for CMR RV EF < 50%; RV GLS worse than −14% for RV EF < 45%), TR interpretation note; adults and children | `CH-38: transposition criteria after arterial and atrial switch (ASE 2016)` |
| 2026-11-10 | CH-39 | ASD and PFO (ASE/SCAI 2015): ASD rims ≥ 5 mm favourable and < 5 mm deficient (TEE), small ASD < 5 mm without RV enlargement or PH needs no closure, TTE/TEE note; atrial septal aneurysm (> 10 mm, total > 15 mm) in the PFO leaf; adults and children | `CH-39: ASD rims, small ASD and atrial septal aneurysm (ASE 2015)` |
| 2026-11-10 | CH-40 | Adult cancer therapy (ASE/EACVI 2014 consensus, JASE version): CTRCD as LVEF decrease > 10 points to < 53%, GLS relative reduction > 15% very likely abnormal and < 8% not significant, with confirmation caveats; shown alongside the ASE 2025 strain threshold (different context) | `CH-40: CTRCD definition and GLS change (ASE/EACVI 2014)` |
| 2026-11-10 | CH-41 | Hypertension (EACVI/ASE 2015, JASE version): LV mass/height^2.7 and RWT severity grades by sex (Table 3, RWT stored as a ratio with the source's 'cm' label as caveat), 3D LV mass index references (European, Japanese), LV geometry classes (Table 5); 2 parameters | `CH-41: LV mass/height^2.7, RWT grades and geometry (EACVI/ASE 2015)` |
| 2026-11-10 | CH-42 | LVAD and temporary mechanical support (ASE 2024, which updates the 2015 document): new leaf 6.10 with pre-implant risk markers (LVEF < 25%, LVIDd < 5.5 cm, TV annulus ≥ 41 mm), AR on support (outflow S/D < 5.0), excessive unloading (LV < 3 cm), recovery on LVAD, TMCS and VA ECMO weaning criteria, examination note; 4 parameters | `CH-42: LVAD and temporary mechanical support criteria (ASE 2024)` |
| 2026-11-10 | CH-43 | Young adult competitive athletes (ASE 2020): LV wall thickness > 15 mm suggests pathology (13–15 mm possible with exercise remodelling), aortic sinus/ascending aorta ≥ 40 mm (men) / ≥ 34 mm (women) uncommon → CTA/CMR, compacted layer < 5 mm with hypertrabeculation, nomogram note; 1 parameter | `CH-43: athlete's heart thresholds (ASE 2020)` |
| 2026-11-13 | CH-44 | Plan the 2026-11-13 content batch (CH-45 to CH-57): empty leaves fillable from ASE documents already obtained | `CH-44: plan the remaining content from obtained documents` |
| 2026-11-13 | CH-58 | Schema and unit layer support values printed in mm/mmHg (coupling-ratio), WU (vascular-resistance), g/m (mass-per-height), mL/min/kg (indexed-flow-rate) and cm/s² (acceleration, exact shift to m/s²); generated types; units doc; tests | `CH-58: add units for coupling ratio, Wood units, g/m, cm/s², mL/min/kg` |
| 2026-11-13 | CH-45 | PH and right heart (ASE 2025 right heart): haemodynamic PH definitions as a note (5.1), abnormal RVSP and supporting signs for pre- vs postcapillary PH from Table 8 (5.2), TAPSE/PASP normal, uncoupling and PAH thresholds in mm/mmHg (5.3); 4 parameters | `CH-45: PH definitions, echo signs and TAPSE/PASP (ASE 2025)` |
| 2026-11-13 | CH-46 | IVC and RA pressure (ASE 2025 right heart): RAP 3/8/15/20 mmHg from IVC size and collapse (Table 4) as a checklist with values; IVC ≤ 2.1 cm in ventilated patients; 1 parameter | `CH-46: RA pressure from IVC size and collapse (ASE 2025)` |
| 2026-11-13 | CH-47 | Diastolic function (ASE 2025): special populations Table 7 (AF, sinus tachycardia, HCM, restrictive, PH, MS, MR, MAC, LVAD, transplant; 10 blocks); HFpEF echo components (Table 8, ESC criteria as summarised), H2FPEF score definition, HFpEF algorithm link; diastolic exercise echo criteria (technique: stress); 9 parameters | `CH-47: diastolic special populations, HFpEF and exercise criteria (ASE 2025)` |
| 2026-11-13 | CH-48 | Aortic stenosis sub-leaves (EACVI/ASE 2017): classical LFLG definition, low-dose DSE criteria (technique: stress) and protocol note; paradoxical LFLG with Table 5 criteria incl. CT calcium score by sex; discordant grading flow status (SVi 35) and stepwise note; asymptomatic severe AS decision markers (> 5.5 m/s, exercise gradient rise > 20 mmHg) and progression note; 2 parameters | `CH-48: low-flow, discordant and asymptomatic AS criteria (EACVI/ASE 2017)` |
| 2026-11-13 | CH-49 | MR/TR mechanism and secondary MR (ASE 2017 native regurgitation): MVP ≥ 2 mm (PLAX), MR aetiology checklist (Table 5), mechanism note; secondary MR EROA ≥ 0.4 and ≥ 0.3 cm² (2D PISA) with considerations note; TR aetiology checklist (Table 12) | `CH-49: MR/TR aetiology, MVP and secondary MR EROA (ASE 2017)` |
| 2026-11-13 | CH-50 | Regurgitation after transcatheter interventions (ASE 2019): residual MR grading after transcatheter MV interventions (Table 7: VCW, VCA, EROA, RVol, RF, PISA radius) with integrative note in 4.5.1; residual TR grading after tricuspid interventions (Table 9: VC, PISA radius, EROA, RVol) with qualitative note in 4.5.2 | `CH-50: residual MR and TR grading after transcatheter repair (ASE 2019)` |
| 2026-11-13 | CH-52 | Masses and thrombus (ASE 2016 embolism): LV thrombus and LA/LAA thrombus recommendations (recommended / potentially useful / not recommended) and timing note; small valve masses (Lambl's excrescences ≤ 2 mm × 3–10 mm, papillary fibroelastoma < 20 mm, Libman-Sacks 1–4 mm); CH-51 marked blocked | `CH-52: thrombus and small-mass criteria (ASE 2016)` |
| 2026-11-13 | CH-53 | Endocarditis (ASE 2016 embolism): vegetation/abscess features (Table 5) and TTE vs TEE note (Table 4) in 3.6.1; vegetation size > 10 mm and > 15 mm with embolic predictors (Table 6) in 3.6.2; TTE/TEE recommendations in 3.6.3; 1 parameter | `CH-53: endocarditis features, vegetation size and TTE/TEE use (ASE 2016)` |
| 2026-11-13 | CH-54 | Cardiomyopathies: HFrEF LVEF < 40% and GLS abnormal/borderline as stage B HF marker (6.1), apical sparing ratio > 2 for amyloidosis and strain-pattern note (6.5), ARVC RV strain patterns note (6.4) from ASE 2025 strain; LVH thresholds by sex in g/m² and g/m^2.7 (6.7) from EACVI/ASE 2015 hypertension; 1 parameter | `CH-54: HF strain markers, amyloid apical sparing, LVH thresholds` |
| 2026-11-13 | CH-55 | Acute aortic syndromes (ASE/EACVI 2015): dissection definitions (Table 7), IMH wall thickness > 0.5 cm with Table 11 features, TTE/TEE note (10.3); coarctation key points (Table 25, 8.6); 1 parameter | `CH-55: aortic dissection, IMH and coarctation criteria (ASE/EACVI 2015)` |
| 2026-11-13 | CH-56 | Paediatric: z-score normal limits (−2 to +2) and z-score model note (ASE 2024 paediatric TTE, registered from PubMed via E-utilities) in 15.1; HCM in children (wall thickness z > 2) and phenocopy note (ASE 2022 HCM) in 15.5; 2 parameters | `CH-56: paediatric z-score limits and HCM in children` |
| 2026-11-13 | CH-57 | Contrast echocardiography (ASE 2018 UEA update, registered from PubMed via E-utilities): ≥ 2 non-visualised LV segments as the indication at rest and during stress (technique: stress), key recommendations (quantitative LVEF, flash, volumes caveat, injection technique); 1 parameter | `CH-57: contrast echo indications (ASE 2018)` |
| 2026-11-13 | TS-07.3.1 | Hazard log (docs/safety/hazard-log.md): 14 hazards (wrong value, unit, indexation, adult/child, qualifiers, superseded, hidden disagreement, TEE/stress, modality, draft status, offline staleness, citation, non-society source, calculation) with severity, controls, linked verification and residual risk | `TS-07.3.1: hazard log with controls and verification` |
| 2026-11-13 | TS-07.2.1 | Copyright assessment: value-level transcription in own format is low risk; near-complete appendix tables (prosthetic catalogue) and full z-score datasets need permission; whom to ask; draft permission request | `TS-07.2.1: copyright assessment and permission-request guidance` |
| 2026-11-13 | TS-07.2.2 | Content policy: 9 rules (society sources only, facts not expression, own-format tables, no figures, notes in own words, cite and link, no calculation, gaps visible, bulk tables need clearance) | `TS-07.2.2: content policy` |
| 2026-11-13 | TS-07.1.1 | EU MDR qualification memo: MDCG 2019-11 steps applied (no patient data, no computation → not MDSW, provisional), assessor points incl. z-score references, controls and change gate, features that would reopen qualification; external review required before go-live | `TS-07.1.1: EU MDR qualification memo` |
| 2026-11-13 | TS-08.6 | Runbooks: content update (seed vs content PR flow, supersession, errata), emergency rollback (revert commit/PR, redeploy last good run, unpublish, checks; also closes TS-06.4.3), secret rotation (credential inventory, routine rotation, leak response, offboarding) | `TS-08.6: runbooks for content update, rollback and secrets` |
| 2026-11-13 | TS-08.8 | Go-live checklist: regulatory/legal, content (SME review, audit), automated gates (ticked), manual QA, security, operations, launch day, first two weeks; owners per item; CH-59 added for indexing published topics | `TS-08.8: go-live checklist` |
| 2026-11-13 | TS-02.4.3 | Shared fixture content tree (fictional values) through loader, discrepancy detection, history and leaf view: agreement across units, disagreement shown side by side, different populations not compared, superseded value in history only | `TS-02.4.3: end-to-end fixture tests for agreement, disagreement, superseded` |
| 2026-11-13 | TS-04.1.3 | Society badges on source chips: issuers as text + tone colour (ESC family, ASE, joint with double border, other), accessible description, ≥ 7:1 contrast in both themes; unit + E2E tests | `TS-04.1.3: society badges with text label and tone colour` |
| 2026-11-13 | TS-04.5.1 | Parameter deep links: <leaf>#p-<parameter id> targets the first table row or list item of that parameter in page order (stable ids), highlighted on arrival; topic URLs already stable via slugs and redirect pages | `TS-04.5.1: parameter deep-link anchors on leaf pages` |
| 2026-11-13 | TS-04.6.1 | Recently viewed: last 10 leaf topics on the home page, newest first, stored device-locally (valvia.recent, try/catch, untrusted data validated as safe paths and plain titles), Clear button, hidden when empty or without JS; privacy page and architecture updated | `TS-04.6.1: recently viewed topics on the home page` |
| 2026-11-13 | TS-06.5.1 | Report a problem link under every section: GitHub issue form (value-problem.yml, label content-issue) prefilled with title and section URL; optional mailto fallback via VALVIA_CONTACT_EMAIL (validated, off by default); About and privacy pages updated | `TS-06.5.1: report-a-problem link per section with issue form` |
| 2026-11-13 | TS-06.4.1 | What's new page generated at build time from the Git history of content/: latest 50 content changes (date, commit or pull request link, subject, linked topics, sources/parameters touched); footer link; CI checks out full history | `TS-06.4.1: What's new page from content Git history` |
| 2026-11-13 | TS-06.4.2 | Content audit trail: workflow on merged content PRs records merge time, approvers (latest review per reviewer), merger, sources and topics in CHANGELOG.md (bot push to main); untrusted PR data via files; merges without approval flagged; seed commits referenced via Git history / What's new | `TS-06.4.2: content audit trail in CHANGELOG from merged PRs` |
| 2026-11-13 | TS-02.2.8 | Prosthetic valve catalogue schema: one file per model and position (position, type, model, labelled sizes) with expected values as published (mean ± SD, mean only, median (IQR), threshold), population and citation; loader, cross-file rules, published number text; docs | `TS-02.2.8: prosthetic valve catalogue schema, rules and loader` |
| 2026-11-13 | TS-05.2.2 | Third-party guard E2E: every request on home, a leaf, About and What's new is same-origin, no web fonts, no raster images, system font stack, SVG-only icons in head and manifest; TS-04.7.4 marked blocked (needs catalogue data, CH-51) | `TS-05.2.2: guard system fonts, SVG icons and same-origin requests` |
| 2026-11-13 | TS-06.1.4 | Source-watcher state and deduplication: candidates keyed by PMID and DOI, dropped when seen before, already registered or duplicated in the batch; state file with first-seen dates, page hashes and last run as sorted JSON; malformed state stops the run | `TS-06.1.4: source-watcher state file and deduplication` |
| 2026-11-13 | TS-06.1.2 | PubMed watcher: E-utilities query (ESC/ASE journals × guideline-type × echo/imaging, records added in the watch window, anonymous tool=valvia), shape-checked parsing into candidates with PMID, DOI, journal and ISO date; comments/editorials/letters/errata dropped; fetch injected for tests | `TS-06.1.2: PubMed query for new society imaging documents` |
| 2026-11-13 | TS-06.1.5 | Errata detection: Crossref 'updates' relations for every registered DOI become candidates linked to the source (kind: erratum/correction/retraction), deduplicated through the state file; first run reports historical notices by design | `TS-06.1.5: detect errata and corrections of registered sources` |
| 2026-11-13 | TS-06.2.1 | Issue per watcher candidate: title, metadata table with PubMed/DOI links, registered sources it may update (title similarity) or corrects (errata), topics to check with links, next steps; labels source-candidate (+ erratum); untrusted titles sanitised (no mentions, no HTML) | `TS-06.2.1: render one triage issue per source candidate` |
| 2026-11-13 | TS-06.1.1 | Weekly source-watch workflow (Mondays + manual): runWatch (PubMed window since last run, Crossref errata, dedupe, issues, state), opens one issue per candidate, commits the state as the bot, opens/comments a watcher-failure issue on failure; CLI with retrying fetch and generic User-Agent | `TS-06.1.1: weekly source-watch workflow with failure notification` |
| 2026-11-13 | TS-06.1.3 | Page watchers for the ASE and ESC guideline lists: document links matched per page, new links reported as candidates (url key), first run records a baseline instead of reporting, duplicate anchors merged with the best title, a page with no document link fails the run; integrated into the weekly run and issues (Page row) | `TS-06.1.3: watch the ASE and ESC guideline pages for new documents` |
| 2026-11-13 | TS-06.2.4 | Clinical change summary for content PRs: base vs head content compared value by value (identity: topic, block, parameter, context, grade, technique, modality, population, source); added/removed/changed rows in the PR template columns, topic status and source registry changes; workflow posts one sticky comment per PR; PR template updated (PO-4 wording) | `TS-06.2.4: generate the clinical change summary for content PRs` |
| 2026-11-13 | TS-06.3.3 | Stale content PR job (daily): content/source PRs idle 7 days get a reminder comment, PRs open 14 days get the review-overdue label once with an escalation comment; drafts and code branches ignored; pure decision logic + thin workflow | `TS-06.3.3: remind and escalate stale content PRs` |
| 2026-11-13 | TS-06.3.5 | SME quick guide (1 page): notification, summary comment, row-by-row check against the source (number, operator, unit, population, technique, locator, discrepancies, history), approve / request changes / merge in the GitHub app, what happens after merge, reminders, review status PRs, emergency path | `TS-06.3.5: one-page SME quick guide for reviewing content PRs` |
| 2026-11-13 | CH-60 | Plan update: methodology leaves (FT-03.19) as CH-61 to CH-64; SME question F8: the taxonomy's DuBois BSA convention vs the ASE 2014 rTOF advice not to use DuBois in congenital heart disease | `CH-60: plan methodology leaves and add SME question F8` |
| 2026-11-13 | CH-65 | F8 now cites the ASE 2014 rTOF statement on DuBois at JASE 2014;27:111-41, p. 120 (the earlier 'p. 8 of the PDF' was not checked and wrong) | `CH-65: fix the page reference of SME question F8` |
| 2026-11-13 | CH-61 | parameter-glossary block type: schema (METH, no values), generated TS types, glossary model sorted by abbreviation or name with synonyms, comparison unit and modalities, definition-list component with anchors g-<parameter id>, default heading | `CH-61: add a generated parameter-glossary block type` |
| 2026-11-13 | CH-62 | Content 14.1: the glossary leaf shows the generated parameter list (every registered parameter with abbreviation, name, synonyms, unit, modalities); Reference & methodology now visible; E2E incl. axe | `CH-62: add the 14.1 glossary leaf` |
| 2026-11-13 | CH-63 | Content 14.2 (values exactly as published, indexed values, BSA: Valvia computes none; ASE rTOF advice against DuBois in CHD, cited p. 120) and 14.4 (which documents, disagreements side by side, previous recommendations, review status and weekly correction checks) as notes | `CH-63: add the units and about-the-sources reference leaves` |
| 2026-11-13 | CH-64 | Content 14.3 key formulas as printed: AS mean gradient, continuity and simplified continuity equation, velocity ratio, % stroke work loss (EACVI/ASE 2017 Table 2, p. 376); SV at an annulus, volumetric RVol/RF/EROA, PISA RFlow/EROA/RVol (ASE 2017 native regurgitation pp. 311–312); display-only note; FT-03.19 done | `CH-64: add the key formulas reference leaf` |
| 2026-11-13 | TS-00.2 | Decision log completed: SME decisions SME-1 to SME-11 with where each is implemented, open SME questions F2/F3/F5/F7/F8 with current handling, and implementation decisions IMP-1 to IMP-5 for the product owner to confirm | `TS-00.2: complete the decision log` |
| 2026-11-13 | TS-05.1.1 | Breakpoint E2E at 360/768/1024 px (no horizontal page scroll, tables scroll in their own region, switches ≥ 44 px) found and fixed 36 px category and society switch buttons; real-device matrix (iOS Safari, Android Chrome, tablet, desktop browsers) documented as a manual pre-go-live check | `TS-05.1.1: breakpoint checks and 44 px category and society switches` |
| 2026-11-13 | CH-66 | Plan sync: FT-03.x rows show seeded/total leaves and what each gap needs (mostly ESC/EACVI documents); FT-03.8 blocked on permission; TS-06.3.1 done (template checklist), TS-06.3.2/06.3.6 manual, TS-06.2.2/06.3.4 blocked on the Claude credential, TS-07.4.2 in progress | `CH-66: sync content feature status and EP-06 blockers in the plan` |
| 2026-11-13 | CH-67 | Taxonomy cross-links shown: See also on topic pages (visible targets, never pointer pages) and pointer pages ('Covered under') for empty leaves whose cross-link leads to content (1.5, 3.2.1.9, 8.11, 8.12, 13.2); pointers do not count as content; Special populations now has a page; topic-list counts only on nodes with children | `CH-67: show taxonomy cross-links and pointer pages` |
| 2026-11-13 | TS-06.2.3 | Source acquisition: PubMed candidates carry the article's own PMC id; issues link the free PMC full text or ask for the PDF to be attached (no PDFs stored in the repo); elink pubmed_pmc_refs (citing articles) deliberately not used | `TS-06.2.3: link free full text or request the PDF in watcher issues` |
| 2026-11-09 | CH-68 | `docs/resources/` git-ignored; content guide says where supplied PDFs live and that they are never committed | `CH-68: git-ignore locally supplied source PDFs` |
| 2026-11-10 | FT-03.3 | Aortic stenosis (3.1.1) from ESC/EACTS 2025 VHD (supplied PDF): concordant severe and moderate criteria, classical and paradoxical low-flow low-gradient and normal-flow definitions, DSE flow reserve, CT calcium score by sex, asymptomatic intervention triggers, TAVI anatomical factors, Figures 6/7/9 linked; 3 new parameters | `FT-03.3: aortic stenosis flow states and intervention triggers (ESC/EACTS 2025)` |
| 2026-11-10 | FT-03.3 | Aortic regurgitation (3.1.2) from ESC/EACTS 2025: Class I and IIb surgical thresholds (Recommendation Table 3: LVESD, LVESDi, LVESVi echo/CMR, LVEF; LVEDD >65 mm from 7.4), proposed CMR LVESVi ≥43, other indications, Figure 5 linked; TAVI for AR note; new parameter lvesd-index, CMR allowed for lv-esv-index | `FT-03.3: aortic regurgitation intervention thresholds (ESC/EACTS 2025)` |
| 2026-11-10 | FT-03.4 | Mitral regurgitation (3.2.1) from ESC/EACTS 2025: severe MR criteria (Figure 10) added to primary MR grading, primary MR intervention thresholds and three-criteria rule (Recommendation Table 6), ventricular SMR lower thresholds, atrial SMR defining criteria by sex, Table 7 TEER outcome criteria, tenting area limit; Figures 11–13 linked; 5 new parameters | `FT-03.4: mitral regurgitation criteria and thresholds (ESC/EACTS 2025)` |
| 2026-11-10 | FT-03.4 | Mitral stenosis and MAC (3.2.2, 3.2.3) from ESC/EACTS 2025: clinically severe and low-gradient severe rheumatic MS, PMC triggers and Table 8 contraindications, unfavourable characteristics, anticoagulation and follow-up notes, Figure 14 linked; degenerative MS and MAC notes; new parameter mitral-valve-area | `FT-03.4: mitral stenosis and MAC (ESC/EACTS 2025)` |
| 2026-11-10 | FT-03.5 | Tricuspid regurgitation (3.3) from ESC/EACTS 2025: severe TR criteria (Figure 15) added to TR grading, mechanism notes, annulus thresholds at left-sided surgery (Rec. Table 9), RV dilatation limits and RV dysfunction / severe dysfunction grading (Figure 15), recommendations, Figure 17 linked, transcatheter notes; 3 new parameters | `FT-03.5: tricuspid regurgitation thresholds (ESC/EACTS 2025)` |
| 2026-11-10 | FT-03.9 | Pulmonary hypertension (5.1–5.3, 5.5) from ESC/ERS 2022 (supplied PDF; Table 10, Figures 4–5 read from rendered pages): haemodynamic definitions note (Table 5), TRV probability categories and Table 10 additional signs, how-to-use note, Figure 5 linked, RV–PA coupling note and Figure 4 RV thresholds, exercise echo note; 3 new parameters | `FT-03.9: PH definitions and echo probability (ESC/ERS 2022)` |
| 2026-11-10 | FT-03.10 | Cardiomyopathies from ESC 2023 (supplied PDF): HCM diagnostic criteria note, LVOTO ≥30 / ≥50 mmHg and provocation (Figure 12 linked), SCD markers (wall ≥30 mm, LGE ≥15%, LVEF <50%; LVEF differs from ASE ≤50% and is flagged), DCM thresholds by sex, NDLVC, ARVC, RCM and hypertrabeculation definitions | `FT-03.10: cardiomyopathy definitions and HCM thresholds (ESC 2023)` |
| 2026-11-10 | FT-03.11 | Pericardial disease from ESC 2025 myocarditis/pericarditis (supplied PDF): effusion size grading and classification (Table 10), pericarditis/myocarditis diagnostic criteria note (Table 4), echo role note, Figures 4, 7, 12, 13 linked | `FT-03.11: pericarditis criteria and effusion size (ESC 2025)` |
| 2026-11-10 | FT-03.6 | Infective endocarditis (3.6) from ESC 2023 (supplied PDF): imaging major criterion and classification (Table 10), modality strengths, vegetation ≥10 mm (Rec. Table 12) and >20 mm right-sided (Rec. Table 21) surgical thresholds, other surgical indications, echo indications (Rec. Table 5); Figures 5, 6, 10 linked; new parameter vegetation-length | `FT-03.6: infective endocarditis imaging criteria and thresholds (ESC 2023)` |
| 2026-11-10 | FT-03.17 | Cardiac masses and embolic sources (12) from EACVI 2021 (supplied PDF): LV thrombus imaging note, LAA velocity <20 cm/s and SEC grades, vegetation size embolic risk (>10/>15/>30 mm), myxoma/fibroelastoma/thrombus features, aortic atheroma grades I–IV added next to ASE/EACVI 2015 (shared parameter aortic-plaque-thickness); new parameter laa-emptying-velocity | `FT-03.17: cardiac masses and embolic sources (EACVI 2021)` |
| 2026-11-29 | CH-72 | Change request 2026-11-29 planned (CH-72 to CH-84); decisions PO-7 (draft corrections pushed directly, SME comment handler), PO-8 (DuBois unless specified, answers F8), PO-9 (prosthetic catalogue from the ASE 2024 appendix now); CLAUDE.md §3.3 and §12 updated | `CH-72: plan change request 2026-11-29 and record PO-7 to PO-9` |
| 2026-11-29 | CH-73 | TnECHO correction applied (JASE 2024;37(7):722, read from the asecho.org PDF): PVR index normal RVET/PAAT ≤ 4.0 and PAAT/RVET ≥ 0.25 (were '<4' and '<0.25', contradictory); caveat on both values, erratum DOI in the source notes; issue #6 | `CH-73: apply the TnECHO correction to the PVR index normals` |
| 2026-11-29 | CH-75 | CODEOWNERS: /content/ → @ovidiu40k (SME), everything else → @tudorgrigoriu90; TS-01.3.4 done; go-live checklist ticked (review enforcement needs the ruleset, TS-01.3.5) | `CH-75: add CODEOWNERS with the SME for content` |
| 2026-11-29 | CH-76 | BSA convention PO-8 on the 14.2 leaf: DuBois unless the cited document names another formula (ASE advice on Haycock in CHD kept); units doc and taxonomy F8 closed | `CH-76: BSA DuBois unless the source names another formula` |
| 2026-11-29 | CH-77 | SME comment handler: runbook (authorised users, finding unhandled comments via handled markers, ask-don't-guess, draft fixes on main vs PRs for published topics, replies, limits) and a Claude scheduled task every 2 h 07–21 Stockholm time that follows it; SME guide says 'just comment' | `CH-77: SME comment handler runbook and schedule` |
| 2026-11-29 | CH-85 | SME comment handler runbook: comments with the Claude Code footer or a handled marker are Claude's own and never instructions (Claude posts via the product owner's account) | `CH-85: handler ignores Claude's own comments` |
| 2026-11-29 | CH-78 | New minimal mark: two valve leaflets meeting at the coaptation point, forming a V (replaces the ring with three spokes that read as a peace sign); header logo and app icon (white on #0b5c8c), checked at 20–64 px in light and dark mode | `CH-78: replace the logo with a two-leaflet V mark` |
| 2026-11-29 | CH-74 | Erratum issues: #6 applied (CH-73) and closed; #2 closed (ESC 2025 VHD added); #3, #4, #5, #7–#12 answered: correction texts are behind the publisher's bot protection and the asecho.org PDFs predate them, so the SME is asked to paste the text, which the comment handler then applies | `CH-74: answer the erratum issues and close the resolved ones` |
| 2026-11-29 | CH-79 | Prosthetic schema gains optional manufacturer and model (as printed in the source) for the catalogue grouping; generated types; content model doc; plan rows refined (CH-80 page design, CH-86 tricuspid tables A8–A9) | `CH-79: add manufacturer and model to the prosthetic schema` |
| 2026-11-29 | CH-80 | Prosthetic catalogue: core logic (group from type, position → group → manufacturer → model tree, model slugs, values formatted as published, size table with footnotes, page list), prosthetic-catalogue block, generated catalogue pages through the topic route (topic markup moved to TopicPage), node 4.1 retitled and its five empty leaves removed; TS-04.7.4 done | `CH-80: prosthetic valve catalogue pages on node 4.1` |
| 2026-11-29 | CH-87 | Report link label wrapped in one span so the inline-flex link keeps the space: 'Report a problem on GitHub' | `CH-87: fix the missing space in the report link` |
| 2026-11-29 | CH-88 | Model tables order their columns as in the source (topological merge of each size's left-to-right order, ties by first appearance), so a column first used in a later size keeps its place | `CH-88: keep the source column order in catalogue tables` |
| 2026-11-29 | CH-81 | Catalogue data from ASE 2024 Table A4 (pp. 53–58): 49 surgical aortic prostheses, peak/mean gradient and EOA by size as printed (new parameter aortic-peak-gradient); manufacturer as printed (Hancock, Biocor, Intact grouped by the maker printed in Tables A5/A9); E2E journey in four taps, caveat, axe, search | `CH-81: add surgical aortic prostheses from ASE 2024 Table A4` |
| 2026-11-29 | CH-82 | Catalogue data from ASE 2024 Table A5 (pp. 58–62): 30 surgical mitral prostheses with peak/mean gradient, peak velocity, PHT and EOA by size as printed (new parameter mitral-peak-gradient); Hancock II and Medtronic Mosaic print identical values (caveat on both); E2E | `CH-82: add surgical mitral prostheses from ASE 2024 Table A5` |
| 2026-11-29 | CH-83 | Catalogue data from ASE 2024 Tables A1–A3 (pp. 51–52): SAPIEN, SAPIEN XT, SAPIEN 3, CoreValve, Evolut R and Evolut with EOA, mean gradient and DVI by size in native AS, and valve-in-valve rows at 1 year (peak/mean gradient, EOA); setting shown per row; E2E | `CH-83: add transcatheter aortic valves from ASE 2024 Tables A1–A3` |
| 2026-11-29 | CH-89 | Catalogue group for entries without a manufacturer renamed 'Other or not specified' (was 'Homografts and other'), so it also fits transcatheter studies without a named valve | `CH-89: rename the catalogue group for unnamed manufacturers` |
| 2026-11-29 | CH-84 | Catalogue data from ASE 2024 Table A6 (p. 61): SAPIEN in the mitral position, mean gradient per study/size and setting (ViV, ViR, ViMAC, all; 'limited data' note), and Table A7 (p. 62): pulmonary homograft, Shelhigh conduit, bioprosthetic limits, Melody, SAPIEN, St. Jude, Carbomedics and On-X mechanical valves with medians (IQR) and limits as printed; new parameter prosthetic-pulmonary-acceleration-time; E2E | `CH-84: add transcatheter mitral and pulmonary prostheses (A6–A7)` |
| 2026-11-29 | CH-86 | Catalogue data from ASE 2024 Table A8 (p. 62, transcatheter tricuspid ViV/ViR, one study) and Table A9 (p. 63): 8 surgical tricuspid prostheses with PHT, mean gradient, E velocity, VTI, VTI ratio, EOA and indexed EOA by size; new parameter prosthetic-tricuspid-vti; all four positions now have models; E2E | `CH-86: add tricuspid prostheses from ASE 2024 Tables A8–A9` |
| 2026-11-29 | CH-90 | Plan sync: FT-03.8 seeded as draft (103 entries from ASE 2024 Tables A1–A9); open grouping and data questions for the SME collected in issue #13 | `CH-90: plan sync after the prosthetic catalogue` |
| 2026-11-29 | CH-91 | Plan corrected: the prosthetic catalogue has 103 entries (A4 49, A5 30, A1–A3 6, A6 1, A7 8, A8 1, A9 8), not 129 | `CH-91: correct the catalogue count in the plan` |
| 2026-11-29 | CH-92 | README gains 'Waiting on the product owner': scheduled comment handler off (usage credits), erratum texts, SME issue #13, source PDFs for 26 empty leaves, repository settings, pre-go-live reviews | `CH-92: list what waits on the product owner in the README` |
| 2026-11-29 | CH-93 | Logo: open-top heart that also reads as a V, in the header and the app icon (white on #0b5c8c); chosen by the product owner from four heart-based options | `CH-93: replace the logo with the open heart mark` |
| 2026-11-30 | CH-94 | Change request 2026-11-30 planned (CH-94 to CH-99): decision PO-10 (index every page while draft; labels stay), CH-59 superseded, hazard H10 control and go-live checklist updated | `CH-94: plan SEO and analytics, record PO-10` |
| 2026-11-30 | CH-95 | Site indexable (PO-10): site-wide noindex removed, 404 keeps noindex (Base `noindex` prop); post-build pipeline/seo writes sitemap.xml (absolute URLs, pages without noindex, so redirects are left out) and robots.txt (all crawlers incl. AI, sitemap link); ADR 0002 amended; E2E for robots, sitemap and 404 | `CH-95: make the site indexable with robots.txt and a sitemap` |
| 2026-11-30 | CH-96 | Per-page metadata: canonical URL (absolute, from VALVIA_SITE), descriptions from content (place, cited documents newest first, subtopics or catalogue sizes, 'Not yet clinically reviewed: verify every value against the original guideline'), Open Graph and Twitter tags with a 1200×630 social preview (source in docs/assets, not precached); 404 without canonical; unit tests and E2E | `CH-96: canonical URLs, content descriptions and Open Graph tags` |
| 2026-11-30 | CH-97 | Structured data: home page WebSite; topic and catalogue pages MedicalWebPage (audience Clinician, cited documents as ScholarlyArticle with DOI, lastReviewed only once reviewed) plus BreadcrumbList; escaped JSON-LD data blocks (CSP unchanged, ADR 0002 amended, CLAUDE.md §10); E2E allows no other inline script | `CH-97: add schema.org structured data to every page` |
| 2026-11-30 | CH-98 | llms.txt (llmstxt.org format): summary, rules for AI assistants (quote the source with society/document/year/table, draft status and verify, units as published, report both values when societies disagree, no patient calculation), every topic page with values by main topic, catalogue positions, site pages; not precached; E2E | `CH-98: add llms.txt for AI assistants` |
| 2026-11-30 | CH-99 | Runbook analytics-and-search: Cloudflare Web Analytics (add site, copy token, repository variable VALVIA_CF_BEACON_TOKEN, run CI, checks), Google Search Console (DNS TXT at Loopia, submit sitemap) and Bing Webmaster Tools (import); linked from runbooks index, go-live checklist, CI/CD and README | `CH-99: runbook for analytics and search-engine registration` |
| 2026-11-30 | CH-100 | SonarCloud findings from today's code fixed: sitemap paths sorted with localeCompare; og-image.html gets lang and title (image unchanged); older findings planned as CH-101 | `CH-100: fix SonarCloud findings in the SEO code` |
| 2026-12-18 | CH-102 | Algorithms redrawn as Valvia flowcharts (PO-11): schema `flowchart` on ALG blocks, graph checks in the content pipeline, nested CSS-only flowchart (mobile stacked, desktop side by side, links where paths rejoin), first chart ESC/EACTS 2025 Figure 7; decision log, CLAUDE.md, content policy, copyright assessment, hazard H15, content guide/model, taxonomy, About page; unit and E2E tests | `CH-102: redraw guideline algorithms as Valvia flowcharts` |
| 2026-12-18 | CH-107 | Flowchart `detail` and `notes` take long text; content check rejects differing copies of one figure's flowchart across topics; content guide/model updated; loader test | `CH-107: long flowchart notes and identical-copy check` |
| 2026-12-18 | CH-103 | Aortic-valve flowcharts (draft, PO-3/PO-11): ESC/EACTS 2025 Figure 5 (AR management), Figure 6 (integrative AS assessment, on the AS grading, discordant, classical and paradoxical low-flow topics), EACVI/ASE 2017 Figure 17 (dobutamine stress echo in classical low-flow AS) | `CH-103: aortic-valve algorithms as flowcharts` |
| 2026-12-18 | CH-104 | Mitral flowcharts (draft): ESC/EACTS 2025 Figure 11 (severe primary MR), Figure 13 (secondary MR without CAD), Figure 14 (rheumatic MS) | `CH-104: mitral-valve algorithms as flowcharts` |
| 2026-12-18 | CH-105 | Right-heart flowcharts (draft): ESC/EACTS 2025 Figure 17 (TR management) and new Figure 16 block (stepwise TR evaluation), ESC/ERS 2022 Figure 5 (echo probability of PH) | `CH-105: tricuspid and PH algorithms as flowcharts` |
| 2026-12-18 | CH-106 | Remaining flowcharts (draft): ESC 2025 pericarditis, tamponade and constriction (Figures 7, 12, 13); ESC 2023 IE diagnosis NVE/PVE and surgical timing (Figures 5, 6, 10); ESC 2023 LVOTO protocol (Figure 12); ASE 2024 elevated prosthetic aortic velocity (Figure 13) and new AR/MR-after-replacement integration blocks (Figures 16, 21) | `CH-106: pericardial, IE, LVOTO and prosthetic algorithms as flowcharts` |
| 2026-12-18 | CH-108 | Unit `m/s/year` for yearly velocity progression (quantity `velocity-progression`), unit test first | `CH-108: add m/s/year unit for velocity progression` |
| 2026-12-18 | CH-109 | SME answers (draft, PO-7): errata 3, 4, 5, 8, 11, 12 recorded (no values affected); RV EDA rows from the 2015 chamber quantification correction (9, 10); homograft values moved to their real columns, mitral Hancock II and Edwards Mosaic removed (13); Vmax progression row replaces the calcium-score rows (14); GLS has no class (15); ASE 2025 right-heart correction recorded, Table 1 still to check (7) | `CH-109: apply SME answers on GitHub issues 3–15` |
| 2026-12-19 | CH-110 | Own pictograms for the 16 top-level categories, home lead section, category and subtopic cards with previews, two-column phone tiles, pictogram beside page titles | `CH-110: friendlier layout with category pictograms` |
| 2026-12-19 | CH-111 | Phone tiles: columns `minmax(0, 1fr)`, long titles wrap; no horizontal scroll at 360 px with wide fonts | `CH-111: stop phone category tiles overflowing 360 px` |
| 2026-12-19 | CH-112 | Figure 11 (severe primary MR) as an interactive decision tree: path derived from answers, backtracking, Start again, whole flowchart collapsed (and shown without JS); `levelOfEvidence` in the flowchart schema; unit tests for every pathway, E2E for disclosure, backtracking, reset, all 8 pathways, 360 px, axe and no-JS | `CH-112: interactive decision tree for severe primary MR algorithm` |
| 2026-12-19 | CH-113 | All 24 redrawn algorithms interactive; `appliesTo` / `exclusions`; fade-out and connectors; pathway inventory generator and `docs/algorithm-paths.md`; audit and guide `docs/algorithms.md`; E2E for every algorithm, keyboard and multi-instance | `CH-113: interactive decision trees for every redrawn algorithm` |
| 2026-12-19 | CH-114 | ASE 2025 Figure 3 (mean LAP, sinus rhythm) and Figure 9 (HFpEF) redrawn as interactive algorithms from the guideline PDF; pathway tests; inventory regenerated | `CH-114: ASE 2025 LAP and HFpEF algorithms as decision trees` |
| 2026-12-19 | CH-115 | ASE 2017 MR, AR, TR and PR integration algorithms (Figures 18, 25, 31, 35) redrawn as interactive algorithms from the guideline PDF; pathway tests; inventory and algorithm guide updated | `CH-115: ASE 2017 regurgitation algorithms as decision trees` |
| 2026-12-20 | CH-116 | New logo and brand colours from the product owner's brand sheet (PO-12): SVG mark redrawn from the sheet (header, app icon with white ring, 1200×630 social preview on white with a turquoise bar); tokens navy #0A2745 / turquoise #4FB7AE, navy accent and wordmark, teal focus, turquoise accent on a navy dark theme; theme colours and manifest; E2E brand checks, axe in both themes | `CH-116: new logo and brand colours (navy and turquoise)` |
| 2026-12-20 | CH-117 | Pre-launch audit received (kept verbatim with a disposition table; restore point 4359f82). Flowchart branch conditions (`onlyIf`) and safe-stop outcomes (`stop`) in schema, path logic, graph checks, decision tree, overview and pathway inventory; unit tests | `CH-117: flowchart branch conditions and safe stops` |
| 2026-12-20 | CH-118 | Audit 01: severe AS Figure 7, the Heart Team → surveillance branch is offered only to asymptomatic patients (`onlyIf`); unit test over every symptomatic pathway, E2E for the restriction, answer revision and overview label | `CH-118: severe AS surveillance only for asymptomatic patients` |
| 2026-12-20 | CH-119 | Audit 02: tamponade Figure 12 asks about haemodynamic stability first (unstable or unknown → safe stop); score answers split at the ≥6 / >6-from-two-categories conflict, with safe stops for the boundary and a missing score; only stable + <6 defers drainage | `CH-119: tamponade stability gate and score boundary safe stop` |
| 2026-12-20 | CH-120 | Audit 03: primary MR Figure 11, eligibility questions from Recommendation Table 6 before the three-marker Class I repair (low risk, durable repair) and the LA-dilatation Class IIa repair (low risk, Heart Valve Centre; else safe stop); pathway test updated, E2E | `CH-120: primary MR eligibility before the three-marker repair` |
| 2026-12-20 | CH-121 | Audit 04: AR Figure 5, "Low surgical risk?" (Recommendation Table 3) before "AV surgery may be considered" (Class IIb) and the repair question; No or not known → safe stop; unit and E2E tests | `CH-121: AR low-risk check before Class IIb surgery` |
| 2026-12-20 | CH-122 | Audit 05: HFpEF Figure 9 answers by modality; inconclusive exercise echo → RHC with PCWP criteria (p. 566); indeterminate resting LAP → exercise testing (p. 556); no interpretable study → safe stop; unit and E2E tests | `CH-122: HFpEF inconclusive exercise study goes to RHC` |
| 2026-12-20 | CH-123 | Audit 06: `rangeOperator` for directional thresholds printed as a range (schema, display, discrepancy signature), validation rule `value-direction`; applied to stress echo ΔEROA, ΔLVEF, ΔMPG, VA ECMO LVEF and LFLG AS mean gradient; unit and E2E tests | `CH-123: keep the direction of thresholds printed as ranges` |
| 2026-12-20 | CH-124 | Audit 07, 11, 13, 15: H2FPEF boundary note at a total of 2; TR EROA 0.40 caveat on the Table 14 row and in the quantitation question, note cites Table 14; diastolic headings name Figure 2 / Figure 3; cardio-oncology strain signal titled as surveillance (relative change), coverage note for ESC 2022 Table 3, children's page titled by scope; content test | `CH-124: boundary and scope flags where the reader acts` |
| 2026-12-20 | CH-125 | Audit 08, 09: prosthetic AVR Figure 13 safe stops for discordant, boundary, between-band or unmeasurable AT, AT/ET and DVI; DVI explained as the table's VR rows; Normal AVR box qualified with Table 7 PPM criteria by BMI; unit test | `CH-125: prosthetic AVR safe stops and BMI-specific EOA criteria` |
| 2026-12-20 | CH-126 | Audit 10: catalogue rule `gradient-order` (mean gradient above the peak of the same statistic needs an "under verification" caveat); Hancock I mitral 31 and 33 mm flagged, values checked against Table A5 and kept; unit and E2E tests | `CH-126: flag catalogue rows whose mean gradient exceeds the peak` |
| 2026-12-20 | CH-127 | Audit 12: search results show the society and year of the cited documents (Pagefind `sources` meta); the two diastolic stress pages are titled with their document and year; unit and E2E tests | `CH-127: society and year in search results` |
| 2026-12-20 | CH-128 | Audit 14: ESC 2023 IE Figures 5 and 6, the cardiac (CTA) and extracardiac imaging indications after definite IE asked one after the other so both can apply; unit test | `CH-128: endocarditis imaging indications can both apply` |
| 2026-12-20 | CH-129 | Audit 16: society filter hides whole sections and jump links citing only the other society, section counts on the buttons, scope line, empty-page notice with Show all; unit and E2E tests | `CH-129: society filter governs whole sections` |
| 2026-12-20 | CH-130 | Audit 17: "Covered under" destinations stay visible in every category with "Values for: …", and a category without coverage gets an explicit statement; E2E | `CH-130: Covered under pages always lead somewhere` |
| 2026-12-20 | CH-131 | Audit 18: category notice with "Show … values" actions that keep the anchor; society filter and jump menu hidden on a page with nothing in the chosen category; E2E | `CH-131: one-click switch for pages opened in another category` |
| 2026-12-20 | CH-132 | Audit 19: schema `setting` and `interpretation` (threshold lists only, rule `value-columns`); threshold lists with them render as a Context, Measurement, Criterion, Interpretation table that stacks into labelled cards at phone width; stress valvular cut-offs re-read from EACVI/ASE 2017 Table 2 p. 109, grouped by lesion, title names dobutamine and prostheses; no number changed | `CH-132: stress table keeps lesion and protocol beside each value` |
| 2026-12-20 | CH-133 | Audit 20: catalogue rows get stable anchors (`#size-26`) and a Pagefind `sizes` meta; search reads a size only after the model is named (two digits or more, never the generation), links to the highlighted row, says when the size is missing and also searches without the size; contiguous native and valve-in-valve cohorts get section headers | `CH-133: model search opens the requested size` |
| 2026-12-20 | CH-134 | Audit 21: on draft topics every recommendation class (decision tree card and whole algorithm) carries "Not yet clinically reviewed"; release-manifest options A/B/C written up as decision PO-12 in the audit disposition | `CH-134: label recommendation classes on draft topics` |

| 2026-12-22 | CH-135 | Reconcile prior audits, implement residual safety and usability fixes, new clinical context and safeguards, parallel IE indications, source-verified draft supplemental prosthetic catalogue, regression tests | `CH-135: implement consolidated draft audit corrections` |

| 2026-12-22 | CH-136 | Implement open issue instructions: taxonomy redirects, reviewed topic statuses, source-specific comparisons, CIED diagnostic pathway, valve imaging, corrected sources and draft prosthetics/genetic cardiomyopathy additions | `CH-136: resolve outstanding SME issue instructions` |

| 2026-12-22 | CH-137 | Correct pre-MVP audit A01–A22: safe AS/IE/MR/AR/HFpEF paths, uncertainty and provenance, source caveats, stale PWA cache replacement and review-status safeguards | `CH-137: implement pre-MVP clinical audit safeguards` |

| 2026-12-22 | CH-138 | Clinical re-audit B01–B19, concomitant surgery, urgency and cause checks, AS indication/mode distinction, reference caveats, unit and anchor safeguards | `CH-138: implement clinical re-audit safeguards` |

| 2026-12-22 | CH-139 | Address MVP audit C01–C14: independent age gates and reset, concomitant surgery, early PVE, pericarditis risk, TR severity, constriction timing, discordant AR/MR grading, HCM eligibility, MCS surveillance, exercise haemodynamics, chamber acquisition and congenital follow-up; clinical sign-off pending | `CH-139: implement MVP clinical audit safeguards` |

| 2026-12-22 | CH-139 follow-up | Keep the pre-render age bootstrap on clinical routes only; homepage performance budget unchanged and targeted browser regression pass | `CH-139: limit population bootstrap to clinical pages` |

| 2026-12-23 | CH-140 | Record 14 outstanding SME issue approvals; source-scoped review status for approved prosthetic observations; retain draft where changed again | `CH-140: record SME approvals and prosthetic source policy` |
| 2026-12-23 | CH-141 | Independent clinical validation V01–V30: 4 release gates, 26 further corrections; 38 substantively amended topics remain draft; source-led disposition | `CH-141: independent clinical validation` |
| 2026-12-23 | CH-142 | Selected Fossil Collar nummulite-inspired rim replaces logo in header, app icon and social preview; established colours and valve preserved | `CH-142: adopt Fossil Collar brand mark` |

| 2026-12-23 | CH-143 | Record the clinical owner’s full approval of revision 0190e10: all 114 populated topics and current prosthetic observations reviewed; conditional future draft ribbons and educational-use disclaimer retained | `CH-143: record full SME clinical approval` |

| 2026-12-23 | CH-144 | Increase nummulite-inspired header mark from 32 to 40 CSS pixels square (+25%); retain exact SVG geometry, wordmark, app icon and social preview | `CH-144: enlarge header logo by 25 percent` |

| 2026-12-23 | CH-145 | Implement U01–U15: source-context link recovery, fault-safe global search, print and row views, structured notes, exact prosthetic finder, navigation and population controls, reversible decision paths, glossary, saved destinations and issue context; approved clinical data unchanged. See [disposition](safety/ux-audit-471cd12-disposition.md). | `CH-145: implement UX audit` |

| 2026-12-23 | CH-146 | Pilot three decorative subtopic pictograms in Infective endocarditis only; complete-set fallback and visual/accessibility tests, unchanged clinical content. See [disposition](safety/subtopic-pictograms-65727c7-disposition.md). | `CH-146: subtopic pictograms` |

| 2026-12-23 | CH-147 | Expand the approved pilot to 130 direct navigation destinations across 31 directories, retain complete-set fallback and all clinical content. See [disposition](safety/subtopic-pictograms-deb28df-disposition.md). | `CH-147: expand subtopic pictograms` |

| 2026-12-23 | CH-148 | Quality-of-life and feature audit: Q1–Q10 and F2–F6, preserving model-level bookmarks and clinical data. See [disposition](safety/qol-audit-2d36be0-disposition.md). | `CH-148: implement reference navigation and QoL audit` |

| 2026-12-23 | CH-149 | Standalone Measurement Atlas home grouping, independent directory and method routes, exact reference association and view gate, safe fingerprinted artwork, private preview isolation, content audit/summary and regression tests; product-owner exception for three exact initial drafts with yellow review ribbons, no clinical approval. [Review workflow](safety/measurement-atlas.md). | `CH-149: publish labelled standalone measurement atlas preview` |

| 2026-12-23 | CH-150 | Compact homepage header and search panel, independent Nummulites disclosures, direct eligible Atlas cards with preview warnings, saved management route and compatibility, recent history recording suspended. | `CH-150: redesign homepage navigation and search` |

| 2026-12-24 | CH-151 | Implement six agreed engineering goals, Goal 5 first; preserve clinical payload and anchors, local age choices, exact prosthetic suggestion/lookup, bidirectional Atlas links, six development previews, transparent About Us and empty directional Explorer. [Safety review](safety/ch151-six-goal-release.md). | `CH-151: implement six-goal Valvia release` |

| 2026-12-27 | CH-155 | Prepared on the integration branch. Replace 43 existing routes, add 121 articles, preserve approved figures and 333 reference connections. No main-branch push or production deployment. | `CH-155: replace the complete TTE atlas with 164 clinically approved methods` |

| 2026-12-28 | CH-156 | Integrated the five-goal handoff on a local review branch; 256 package checksums and all 42 staged paths verified. Additional illustration race and inline-vector regression checks; follow-up resolved new viewer reliability findings. Live revision `616862f`: CI #257 passed, 1,487 files byte-identical to the official artifact. Clinical content unchanged. Three older sealed-template reliability flags remain. | `CH-156: Improve Atlas navigation, loading and approved navigation art` |

| 2026-12-28 | CH-157 | Stage Insights notice-only handoff with accurate hosting and storage disclosures, an explicit offline download, and legacy analytics providers disabled. Keep report service and synthetic verification outside the public checkout. Collector activation and production push require separate approval. | `CH-157: prepare inactive Valvia Insights release` |

| 2027-01-01 | TS-08.9 | Reconciled Under Review v1.2 against protected-release draft #78; owner-only workspace, independent prototype history and shared public-tree/tar guard. Private activation requires verified host acceptance; no main push or production deployment. | `TS-08.9: integrate private Under Review workspace` |
