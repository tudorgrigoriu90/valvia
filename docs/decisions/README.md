# Decision log

> **Purpose:** product-owner and SME decisions that change how Valvia is built or governed.
> **Audience:** everyone. **Last updated:** 2026-12-20
> Architecture decisions live in [`../adr/`](../adr/README.md). The SME's clinical decisions are summarised below; their full wording
> and effect on the topic tree are in the [taxonomy](../product/valvia-taxonomy.md#sme-decisions-2-nov-2026).

| # | Date | Decided by | Decision | Consequences |
|---|---|---|---|---|
| PO-1 | 2026-11-02 | Product owner | Code, config, tests and docs are committed directly to `main`; one task per push; TDD; coverage ≥ 80 %; README and task plan updated with every push | Supersedes backlog §0 rules 1–2; `CLAUDE.md` §2–3 |
| PO-2 | 2026-11-02 | Product owner | No `gh-pages` branch and no hosted PR previews; content reviews happen in PRs targeting `main` | [ADR 0005](../adr/0005-pages-actions-deploy-no-previews.md); TS-01.3.3 dropped |
| PO-3 | 2026-11-02 | Product owner | **Initial content seed without approval:** Claude Code fetches the source documents, builds the initial content and pushes it directly to `main`, without SME approval | Every seeded topic has `status: draft` and the site labels it "Not yet clinically reviewed" until the SME reviews it; values only from fetched or supplied documents with locators, never from memory; later content changes go through PRs reviewed by the SME (`CLAUDE.md` §3.2–3.3) |
| PO-4 | 2026-11-09 | Product owner | **Units as published:** every value is shown in the unit printed in the guideline; no conversion to house units | Supersedes NFR-15 house units, the display part of TS-02.2.7 and pending SME question F4; the unit layer only compares values across sources (discrepancies); CH-18 |
| PO-5 | 2026-11-09 | Product owner | **Four main categories:** Adults, Children, **TEE** and **Stress echo**, chosen in the header; TEE and stress values are their own categories | New value field `technique`; new top-level TEE branch; TEE and stress content from ASE / EACVI documents; CH-19 to CH-21, CH-24 to CH-28 |
| PO-6 | 2026-11-09 | Product owner | Besides normal and abnormal cut-offs, show **mildly, moderately and severely abnormal** grades wherever the source publishes them | Content only, never derived; CH-22, CH-23 |
| PO-7 | 2026-11-29 | Product owner | **Draft corrections without a PR:** while a topic is `draft` (not yet SME-reviewed), corrections requested by the product owner or the SME (issue or PR comments, erratum notices) are made by Claude and pushed directly to `main`. A scheduled Claude task reads the SME's comments and applies them | The SME instructs by comment instead of editing; every fix is recorded in the task plan and answered on the issue; `published` topics keep the PR flow (`CLAUDE.md` §3.3); CH-72, CH-77 |
| PO-8 | 2026-11-29 | Product owner | **BSA:** use the DuBois formula **when the source does not specify** another formula (answers F8) | 14.2 note updated; documents that name another formula (e.g. Haycock in CHD) are followed; Valvia still computes no BSA; CH-76 |
| PO-9 | 2026-11-29 | Product owner | **Prosthetic catalogue now:** list the normal Doppler values of every prosthesis in the ASE 2024 appendix (Tables A1–A7), grouped by position → bioprosthetic / mechanical / transcatheter → manufacturer → model → size | Supersedes the wait for publisher permission (CH-51); the product owner accepts the copyright risk; the permission request in the copyright assessment stays recommended; CH-79 to CH-84 |
| PO-11 | 2026-12-18 | Product owner | **Algorithms on the page:** guideline algorithms (severity work-ups, management and decision flowcharts) are shown in Valvia, redrawn in Valvia's own format as flowcharts, instead of only linking to the figure | Supersedes SME decision 5 ("link to the source") and content-policy rule 4 for algorithms; the source figure is never copied or traced; the decision logic, thresholds and recommendation classes are transcribed from the figure's own text with its locator, every flowchart says it is redrawn and links to the original; screenshots were rejected because the ESC, EACVI and ASE documents are "All rights reserved"; hazard H15; CH-102 to CH-106 |
| PO-12 | 2026-12-20 | Product owner | **Brand:** the logo is a trileaflet aortic valve seen en face whose commissures form a V, with brand colours deep navy #0A2745 and muted turquoise #4FB7AE | Replaces the open-heart mark (CH-93); used in the header, app icon, social preview and site colours; turquoise only as fill or on dark backgrounds, never as text on light ones; CH-116 |
| PO-10 | 2026-11-30 | Product owner | **Index everything now:** every page may be indexed by search engines and AI crawlers, draft topics included | Reverses the no-indexing part of PO-3 and supersedes CH-59; draft pages keep the "Not yet clinically reviewed" label and banner, and page descriptions say to verify values against the guideline; hazard H10 updated; CH-94 to CH-98 |

## SME decisions (2 Nov 2026, TS-00.2)

| # | Topic | Decision | Implemented by |
|---|---|---|---|
| SME-1 | Population | Adults **and** children | Root 15, `ageGroup` on every value, category switch (PO-5) |
| SME-2 | Sources | ESC (incl. EACVI) and ASE only; paediatric z-score datasets cited by them allowed (F1) | Source allowlist in the registry rules; `citedBy` on datasets |
| SME-3 | Superseded values | Keep as history | "Previous recommendations" (TS-02.4.2) |
| SME-4 | CT / CMR cut-offs | Include, badged | `modality` on every value; CT/CMR badges (TS-04.7.3) |
| SME-5 | Algorithms | Link to the source, never redraw (**superseded by PO-11**: redrawn as Valvia flowcharts) | `algorithm-reference` blocks |
| SME-6 | Prosthetic model/size values | Include | Catalogue schema (TS-02.2.8); data waits for publisher permission (CH-51) |
| SME-7 | Language | English only | |
| SME-8 | Units / BSA | mm, cm², m/s, tissue Doppler cm/s; DuBois BSA | Units superseded by **PO-4** (as published); BSA wording open as **F8** |
| SME-9 | Priorities | All P1, two delivery waves | Waves W1 / W2 in the task plan |
| SME-10 | Approval | The SME is the only content approver; Claude clinical-reviewer persona as advisory second reviewer | Content PR flow (`CLAUDE.md` §3.2), audit log (TS-06.4.2) |
| SME-11 | Missing topics | Proceed with the current tree | Paediatric nodes proposed, see F2 |

## Open questions for the SME

| # | Question | Raised | Current handling |
|---|---|---|---|
| F2 | Paediatric scope: nodes 8.0, 8.13, 8.14, root 15; fetal echo? | 2026-11-02 | Nodes kept; no fetal content |
| F3 | Do other ESC associations (EAPCI, HFA, EHRA) count as ESC? | 2026-11-02 | Accepted with a warning by the registry rules |
| F5 | Gaps in prosthetic coverage without manufacturer charts | 2026-11-02 | Gaps shown as "no society-endorsed value" |
| F7 | RV diastolic grading: Table 1 vs Table 6 of ASE 2025 right heart | 2026-11-10 | Not entered |
| F8 | ~~BSA formula~~ | 2026-11-13 | Answered by PO-8 (2026-11-29): DuBois unless the source specifies another formula |

Full wording: [taxonomy, Appendix B](../product/valvia-taxonomy.md).

## Decisions taken during implementation (for the product owner to confirm)

| # | Date | Decision | Why | Where |
|---|---|---|---|---|
| IMP-1 | 2026-11-13 | "Report a problem" link per **section**, not per value | A link in every table cell does not fit 360 px tables; the form asks which value | TS-06.5.1 |
| IMP-2 | 2026-11-13 | What's new lists all commits under `content/`, not only merged PRs | During the seed (PO-3) content lands as direct commits | TS-06.4.1 |
| IMP-3 | 2026-11-13 | Prosthetic picker blocked until catalogue data exists | Cannot be built or tested without data; data waits for publisher permission | TS-04.7.4, CH-51 |
| IMP-4 | 2026-11-13 | The source watcher never adds `new-source` itself | Drafting starts only after a person triages the issue | TS-06.2.1 |
| IMP-5 | 2026-11-13 | Report-a-problem e-mail fallback only when `VALVIA_CONTACT_EMAIL` is set | No maintainer address may be hard-coded | TS-06.5.1 |
