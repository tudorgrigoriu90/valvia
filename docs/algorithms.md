# Clinical algorithms: interactive decision trees

> **Purpose:** how Valvia shows guideline algorithms, how to add, change and version one, and where every algorithm
> stands. **Audience:** engineers, Claude Code sessions, SME. **Last updated:** 2026-12-22

Every guideline algorithm that Valvia redraws (decision PO-11) is shown as an **interactive decision tree**
(CH-112, CH-113): the reader answers one question at a time and sees only the path that applies, with the whole
flowchart one tap away for checking. Algorithms that are criteria figures rather than decision logic stay a cited
link. The source figure is never copied; the original stays linked under every algorithm.

## How it works

```mermaid
flowchart LR
  yaml["content/topics/*.yaml<br/>algorithm-reference.flowchart"] -->|JSON Schema + checkFlowchart| loader[core/content loader]
  loader --> page[AlgorithmReference.astro]
  page --> tree["DecisionTree.astro<br/>every node rendered once (hidden pool)"]
  page --> whole["FlowChain.astro<br/>whole flowchart, collapsed"]
  tree --> script["scripts/decision-tree.ts<br/>state = list of answers"]
  script -->|walkPath / choose| engine[core/content/decision-path.ts]
  loader --> inventory["npm run gen:algorithm-paths<br/>docs/algorithm-paths.md"]
```

| Layer | Where | Does |
|---|---|---|
| Decision graph | `flowchart` on an `algorithm-reference` block (YAML) | Declarative, serialisable, typed by `schema/common.schema.json` (`schema/generated/topic.ts`) |
| Graph checks | `core/content/flowchart.ts` (`checkFlowchart`) | Unique ids, known targets, no loops, every node reachable; runs in `npm run validate:content` |
| Engine (state → path) | `core/content/decision-path.ts` | `walkPath(graph, answers)` derives the visible path; `choose` records an answer and drops every later one; `everyPath` lists every pathway. Pure, framework-free |
| Presentation | `site/components/DecisionTree.astro`, `site/scripts/decision-tree.ts` | Cards and answer buttons; the script keeps only the answers and re-derives the path. One state per tree, so several trees on a page are independent |
| Whole flowchart | `site/components/FlowChain.astro` | All branches, collapsed under the tree; shown in full when JavaScript is off |
| Review inventory | `pipeline/algorithms/paths.ts` → [`algorithm-paths.md`](algorithm-paths.md) | Every pathway of every algorithm in words, for the SME; a unit test fails when it is stale |

Interaction: the starting point and the first question are shown first (with "Applies to" / "Not for" above them
when the source states them). Choosing an answer reveals only the next question or the outcome and moves focus to it;
answered questions stay, with the chosen answer pressed and ticked. Choosing another answer on an earlier question
removes everything after it. **Start again** clears every answer without reloading. Outcomes are highlighted and carry
the class of recommendation and level of evidence when the source prints them.

### Independent opening branches (issue #36)

When a source's indications may coexist, `flowchart.parallelStart` changes only the opening question to explicit multi-selection. `exclusiveTarget` names a root branch that clears all other choices; `outcomeOrder` lists outcome ids in presentation priority, never a new medical recommendation. `adaptation` and optional `referenceLinks` explain which logic is Valvia's rather than reproducing the source figure. Optional `branchDetails` explains a root option and appears in both interactive and whole views. Every selected branch uses the same declarative graph in a separately keyed decision tree. An unchecked branch is immediately hidden and its answers cleared; unrelated branches stay visible. A new choice requires Continue to open its questions. A live summary lists independently reached outcomes with urgent findings first; it never replaces their recommendation cards. Start again resets every branch and returns focus to the first checkbox.

```mermaid
flowchart TD
  Selection[Select all applicable positive features or exclusive alternative] --> Continue
  Continue --> A[Independent path A]
  Continue --> B[Independent path B]
  A --> Summary[Ordered display of reached results]
  B --> Summary
  Selection -->|exclusive alternative clears other answers| C[Additional review check]
  C --> Summary
```

The first use is ESC 2023 IE Figure 10, with the additional indication/unknown check and surveillance result expressly labelled a Valvia adaptation of §§8.1 and 8.2.2 (Recommendation Tables 12 and 19). This topic remains `draft`, and the adaptation must receive clinical SME review. Graph validation rejects malformed root/priority references and conditions depending on the parallel opening. E2E tests cover explicit choice, independent state, priority, resets, keyboard and mobile (360 px); the pathway inventory enumerates each branch's paths independently.

**No calculation (medical-device boundary).** The reader chooses the answers; Valvia never takes a measurement and
compares it with a threshold. Thresholds, operators (>, ≥, <, ≤), units and AND/OR wording therefore live in the
question text exactly as printed, and their correctness is part of the clinical review, not of a numeric test.

## The algorithm schema

An algorithm is an `algorithm-reference` block (`tag: ALG`) with `title`, `citation` (source id + figure/page
locator; the source registry holds publication, year and DOI), optional `url`, and a `flowchart`:

| Field | Meaning |
|---|---|
| `start` | Id of the root node |
| `appliesTo`, `exclusions` | Who the algorithm is for and who it excludes, as stated by the source (shown before the first question) |
| `nodes[]` | `step` (informational box, `next`), `decision` (two or more `branches`: `label` + `to`), `outcome` (terminal) |
| `text`, `items`, `detail` | Box text in Valvia's words with thresholds as printed; criteria lists (compound criteria); box footnote |
| `recommendationClass`, `levelOfEvidence` | On a box or a branch, only when the source prints them |
| `onlyIf` (branch) | List of `{ node, answer }`: the branch is offered only when each named earlier question was answered with that label (e.g. "asymptomatic patients only" after converging paths). The overview prints "Only when … was answered …" |
| `stop: true` (outcome) | Safe stop: Valvia draws no conclusion on this path (source silent, discordant or unavailable values, unresolved clinical reading). Shown as "No conclusion from Valvia" in warning colours; the text says what to consult |
| `notes` | Abbreviations and figure footnotes |
| `parallelStart` | Optional multi-selection opening configuration: exclusive target, result presentation priority, adaptation citation, references and branch explanations |

Converging paths point at the same node id; a shared outcome is one node. When converging paths must remember an
earlier answer (a branch the source restricts to some patients), restrict that branch with `onlyIf` instead of
duplicating nodes; graph checks (`checkFlowchart`) reject conditions that name an unknown question or answer, a
question left with no offered answer, and a conditional branch that no answer path offers. Multiple-choice questions have more than
two branches. An unavailable measurement or an indeterminate result is modelled only when the source has a branch or
box for it; a missing measurement is never treated as a negative answer. Where the source has no box but a real
patient can fall between the printed options (unknown status, boundary values, discordant measurements), the
pre-launch audit (2026-12-20) asks for a **safe stop** (`stop: true`) rather than forcing an answer. Review status and content version come from
the topic (`status: draft` shows "Not yet clinically reviewed") and the build. On a draft topic every recommendation
class also carries "Not yet clinically reviewed" beside it, in the decision tree and the whole algorithm (CH-134, audit 21).

## Adding or changing an algorithm

1. Read the figure in the source PDF: its text layer for the wording, the rendered page for the arrows. Never trace or
   copy the figure.
2. Write the `flowchart` in the topic YAML (see the [content guide](content-guide.md)). Thresholds, operators and units
   exactly as printed; one node per box; `appliesTo` / `exclusions` from the figure title or legend.
3. `npm run validate:content` (graph checks), then `npm run gen:algorithm-paths` and read the new pathways in
   [`algorithm-paths.md`](algorithm-paths.md) against the figure, one by one.
4. No code change is needed: every `flowchart` is rendered as a tree, and `tests/e2e/algorithms.spec.ts` walks it.
   For a high-risk algorithm add a unit test that pins each pathway to its outcome (see the Figure 11 test in
   `core/content/decision-path.test.ts`).
5. Versioning: the algorithm is versioned with its topic in Git. A new edition of the guideline is a new source; the
   old algorithm stays under "Previous recommendations" through the usual supersession rules. Draft topics are
   corrected directly (PO-3/PO-7); published ones change only through a content PR approved by the SME.

## Inventory (2026-12-19)

### Interactive (redrawn) algorithms

All are `draft` (not yet clinically reviewed). Every pathway is listed in [`algorithm-paths.md`](algorithm-paths.md).

| Source | Figures | Topics | Status |
|---|---|---|---|
| ESC/EACTS 2025 VHD | 5, 6 (×4 topics), 7, 11, 13, 14, 16, 17 | AR, AS grading/discordant/low-flow, asymptomatic AS, primary and secondary MR, MS, TR | Migrated from static (CH-112/113) |
| ESC 2025 myocarditis and pericarditis | 7, 12, 13 | Pericarditis, tamponade, constriction | Migrated |
| ESC/ERS 2022 PH | 5 | Echo probability of PH | Migrated |
| ESC 2023 endocarditis | 5, 6, 10 | IE diagnosis (NVE, PVE), surgical timing | Migrated |
| ESC 2023 cardiomyopathies | 12 | LVOTO protocol | Migrated |
| EACVI/ASE 2017 stress echo (non-ischaemic) | 17 | Low-flow AS dobutamine stress | Migrated |
| ASE 2024 prosthetic valves | 13, 16, 21 | Prosthetic aortic obstruction, prosthetic AR and MR integration | Migrated |
| ASE 2025 diastolic function and HFpEF | 3, 9 | Diastolic dysfunction grading (mean LAP), HFpEF diagnosis | New (CH-114), was link-only |
| ASE 2017 native valvular regurgitation | 18, 25, 31, 35 | MR, AR, TR and PR severity integration | New (CH-115), was link-only |

### Link-only references

| Block | Source | Status |
|---|---|---|
| `atrial-secondary-mr#algorithm` | ESC/EACTS 2025, Figure 12 | Stays a link: criteria for atrial SMR side by side, no decision sequence |
| `pericarditis-and-myopericarditis#lake-louise` | ESC 2025, Figure 4 | Stays a link: CMR criteria table (methods, example images, reporting parameters); its one rule (2 of 2 main criteria = CMR-proven myocarditis, 1 of 2 = CMR-uncertain) could become a small tree if the SME wants it |
| `tavi-imaging#factors-figure` | ESC/EACTS 2025, Figure 9 | Stays a link: factors to weigh, no decision sequence |

## Open points for clinical review

- **Levels of evidence:** the ESC figures print classes only. Mapping an outcome to a row of the recommendation tables
  (and so to its level of evidence) is a clinical judgement; it is left to the SME (Figure 11 first).
- **Criteria figures:** whether ESC/EACTS Figure 12, ESC 2025 Figure 4 and ESC/EACTS Figure 9 should become criteria
  checklists instead of links is a product decision.
- **ASE 2025 Figure 3 (LAP):** (1) when no additional variable is abnormal the figure ends at "Normal LAP" without a
  grade (normal diastolic function or grade 1); Valvia shows "Normal LAP" and says so. (2) The exclusions box reads
  "MAC, MR, MS"; the legend's wording (severe primary MR, any MS, moderate or severe MAC) is used. (3) "Use the
  supplemental methods" lists them without a combining rule, so that route ends without a conclusion. (4) The
  figure's TR velocity / PASP criterion depends on whether RAP can be estimated (text p554), stated on the first card.
- **ASE 2017 integration algorithms (Figures 18, 25, 31, 35):** (1) the "Indeterminate" box stands beside the flow in
  each figure; Valvia offers it as an answer to the first question and to the quantitation step. (2) Figure 31 (TR):
  severe VC width renders as ≥0.7 cm while the figure's text layer reads >0.7 cm (moderate ends at 0.69 cm); severe
  EROA is printed >0.4 cm² while the moderate range ends at 0.4 cm² and the text cites ≥0.4 cm². (3) Figure 18 (MR):
  mild criteria print VCW ≤0.3 cm and PISA radius ≤0.3 cm; the text describes VCW <0.3 cm. All kept as printed.
- **Thresholds at equality:** each question keeps the source's operator; the reviewer should check every ≥/> and ≤/<
  in [`algorithm-paths.md`](algorithm-paths.md) against the figure.
- **Licensing:** the redrawn logic is Valvia's own presentation of the published decision criteria with attribution and
  a link ([copyright assessment](safety/copyright-assessment.md)); no figure, screenshot or trace is reproduced, and
  Valvia does not imply endorsement by ESC, EACVI or ASE. Source PDFs stay outside Git.
