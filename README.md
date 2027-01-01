# Valvia

Quick lookup of echocardiography reference and cut-off values (adult and paediatric) from
**ESC (incl. EACVI)** and **ASE** documents. Every value is cited, disagreements between societies
are shown side by side, and superseded values stay visible as "Previous recommendations".
Mobile first, works offline, static site on GitHub Pages. Supplemental prosthetic study observations are separately labelled with individual review status, not society-endorsed reference limits.

Live site: <https://valvia-echo.se/>

> **Disclaimer:** Valvia is an educational reference aid. Interactive pathways are not validated to direct individual care. Always verify values against the original guideline.

## Current status

Private staging work in progress · [Under Review design and operations](docs/under-review-workspace.md). The optional owner workspace requires separate host verification and activation. Public deployment remains independent.

| | |
|---|---|
| Release | R0: Walking skeleton |
| Last completed task | CH-156 · Combined QoL 1–5 live and verified |
| Next task | CH-157 · Review the Insights notice and independent offline settings with all statistics disabled. Obtain release authorisation before publication. |
| Full plan | [`docs/TASK_PLAN.md`](docs/TASK_PLAN.md) |

UX release: [implementation and clinical preservation record](docs/safety/ux-audit-471cd12-disposition.md). The catalogue finder, exact row links, global search, responsive tables, print, glossary, saved references and pathway revision improve navigation only.

Subtopic pictograms: [full rollout and verification record](docs/safety/subtopic-pictograms-deb28df-disposition.md). These are decorative navigation landmarks, not clinical illustrations; complete sibling sets fall back together if an icon is missing.

QoL release: [implementation and verification record](docs/safety/qol-audit-2d36be0-disposition.md). Finder return, device-only saved references, population-aware search, algorithm discovery, section sharing, change filtering, source reuse and exact row focus preserve clinical content and the educational-use boundary.

CH-151: [release safety and maintenance record](docs/safety/ch151-six-goal-release.md). The reference data, review status, exact Atlas preview figures and existing clinical logic remain unchanged. No clinical interaction assertions or donation action ship in this release.

CH-155 replaces the public TTE Measurement Atlas with 164 approved articles. The [release record](docs/safety/approved-tte-atlas.md) covers the sealed source, reference links, offline upgrade and rollback. See the [separate private imaging workflow](docs/safety/ch153-imaging-interactions.md) for authoring and rehearsal profiles.

## Waiting on the product owner

Outstanding human review and configuration decisions (details in [`docs/TASK_PLAN.md`](docs/TASK_PLAN.md)):

- **SME comment handler:** the Claude scheduled task exists but is switched off because its model needs usage credits;
  turn it back on (or pick another model) under scheduled tasks in Claude ([runbook](docs/runbooks/sme-comments.md)).
- **Clinical review:** Ovi approved all content in release 0190e10 on 23 December 2026. All 114 populated topics and the current prosthetic observations are reviewed; unpopulated taxonomy entries are not reviewed. New substantive clinical changes must return to draft before further SME approval. See [clinical sign-off record](docs/safety/clinical-signoff-0190e10.md) and [independent validation implementation](docs/safety/independent-clinical-validation-b1925b8-disposition.md). Clinical content review does not establish regulatory clearance or validate decision pathways for individual care.
- **Source PDFs** for remaining empty leaves (mostly ESC/EACVI and congenital documents), placed in `docs/resources/`.
- **Repository settings:** `main` ruleset letting `github-actions[bot]` push (audit log, source watcher), CODEOWNERS review,
  auto-merge (TS-01.3.5, TS-06.3.2).
- **Privacy and search** — configure the private contact and follow the [Insights release checks](docs/runbooks/analytics-and-search.md). Statistics stay off by default. Search Console and Ads exports are handled separately.
- **Reviews before go-live:** MDR memo and copyright assessment (now also the catalogue, PO-9), screen-reader and
  real-device checks ([go-live checklist](docs/runbooks/go-live-checklist.md)).

## Quick start

Prerequisites: Node.js version in [`.nvmrc`](.nvmrc) (22.23.4 or later) and npm.

```bash
npm install
npm run dev       # local site at http://localhost:4321/valvia/
npm run build     # static output in dist/
npm run lint      # ESLint, zero warnings
npm run typecheck # astro check (TypeScript strictest, incl. .astro files)
npm run format    # Prettier (code only; Markdown is hand-formatted)
npm test          # unit tests with coverage (≥ 80 % global, 100 % safety-critical)
npm run test:e2e  # Playwright E2E against the production build (run build first)
npm run check:links -- --site  # internal links in docs and dist/
npm run gen:types # regenerate TypeScript types after a schema change
npm run validate:content  # validate all YAML under content/ (file:line:column messages)
npm run verify    # everything above in order: run before every push
```

Local Playwright browsers: `npx playwright install chromium` once. See [testing guide](docs/testing.md).

## Repository layout

| Path | Contents |
|---|---|
| `CLAUDE.md` | Engineering guidelines every contributor and Claude session follows |
| `docs/TASK_PLAN.md` | Task status and push log |
| `docs/architecture.md` | Architecture overview with diagrams |
| `docs/adr/` | Architecture Decision Records |
| `docs/product/` | Product backlog and content taxonomy |
| `site/` | Astro app (rendering only) |
| `core/` | Framework-free domain logic |
| `content/` | Clinical content as YAML (changes via SME-approved PR) |
| `schema/` | JSON Schemas and generated types |
| `pipeline/` | Update pipeline scripts |
| `.github/workflows/` | GitHub Actions (CI and deploy) |
| `astro.config.mjs` | Site configuration (base path from `VALVIA_BASE`) |

## How to contribute

Read [`CLAUDE.md`](CLAUDE.md) first. In short:

- Experiment in private staging; submit all code, config, tests and docs through protected PRs to `main`. Automated checks and a single explicit owner publication approval protect the live site. See [simple staging and release](docs/decisions/simple-staging-release.md).
- Clinical data (`/content/**`, source registry): **pull request**, approved only by the SME.
- TDD, coverage ≥ 80 %, docs in Markdown with Mermaid diagrams, README and task plan updated with every change.

## Documentation

- [Engineering guidelines](CLAUDE.md)
- [Task plan](docs/TASK_PLAN.md)
- [Architecture](docs/architecture.md)
- [Architecture Decision Records](docs/adr/README.md)
- [Content guide](docs/content-guide.md)
- [Content model reference](docs/content-model.md)
- [Clinical algorithms (decision trees)](docs/algorithms.md) and [pathway inventory](docs/algorithm-paths.md)
- [Units and conversions](docs/units.md)
- [Testing guide](docs/testing.md)
- [Hazard log](docs/safety/hazard-log.md)
- [Clinical re-audit f89bc68 disposition](docs/safety/clinical-reaudit-f89bc68-disposition.md) (historical engineering disposition)
- [Pre-MVP audit 9094d89 disposition](docs/safety/pre-mvp-audit-9094d89-disposition.md) (historical engineering disposition)
- [Full clinical content approval of revision 0190e10](docs/safety/clinical-signoff-0190e10.md)
- [Independent clinical validation b1925b8 disposition](docs/safety/independent-clinical-validation-b1925b8-disposition.md) (historical engineering disposition)
- [December 23 SME issue disposition](docs/safety/sme-issues-2026-12-23.md)
- [December 22 SME issue disposition](docs/safety/sme-issues-2026-12-22.md)
- [December 22 clinical audit disposition](docs/safety/audit-2026-12-22-disposition.md) (historical engineering disposition)
- [Follow-up audit engineering disposition 2026-12-21](docs/safety/audit-2026-12-21-followup-disposition.md) (historical engineering disposition)
- [Pre-launch audit 2026-12-20](docs/safety/audit-2026-12-20.md) and its [disposition](docs/safety/audit-2026-12-20-disposition.md) (restore point: commit `4359f82`)
- [Copyright assessment](docs/safety/copyright-assessment.md)
- [Content policy](docs/safety/content-policy.md)
- [EU MDR qualification memo](docs/safety/mdr-qualification.md)
- [CI/CD](docs/ci-cd.md)
- [SME quick guide](docs/sme-quick-guide.md): reviewing a content PR on a phone
- [Content audit log](CHANGELOG.md): approver, merger and time of every merged content PR
- [Source watchers](docs/source-watchers.md): weekly detection of new and corrected documents (EP-06)
- [Runbooks](docs/runbooks/README.md): content update, emergency rollback, secret rotation, [analytics and search](docs/runbooks/analytics-and-search.md), [go-live checklist](docs/runbooks/go-live-checklist.md)
- [Decision log](docs/decisions/README.md)
- [Product backlog](docs/product/valvia-backlog.md)
- [Content taxonomy](docs/product/valvia-taxonomy.md)

## License

[Apache License 2.0](LICENSE)

Private imaging authoring and review is gated by `VALVIA_ATLAS_PRIVATE_PREVIEW=1` for the local private build only. Do not copy private source packages or generated review artifacts into the public build. See `docs/safety/ch153-imaging-interactions.md`.
