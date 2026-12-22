# Content guide

> **Purpose:** how to draft, cite and review clinical content so that any session can add a leaf from this guide alone.
> **Audience:** Claude Code sessions, engineer, SME. **Last updated:** 2026-12-19
> **Reference:** field-by-field schema in [`content-model.md`](content-model.md); rules in [`CLAUDE.md`](../CLAUDE.md) §12 and the [content policy](safety/content-policy.md).

## 1. Workflow

```mermaid
flowchart LR
    pick["Pick a leaf<br/>(docs/TASK_PLAN.md, FT-03.x)"] --> doc["Get the source document<br/>(ASE PDF from asecho.org,<br/>ESC/EACVI PDF supplied by a person)"]
    doc --> read["Read the table in the PDF<br/>(render the page if the table is an image)"]
    read --> reg["Register the source<br/>(content/sources, metadata from PubMed)"]
    reg --> params["Add missing parameters<br/>(content/parameters)"]
    params --> blocks["Add blocks + values to the leaf<br/>(content/topics/&lt;id&gt;.yaml)"]
    blocks --> check["npm run validate:content<br/>npm run verify"]
    check --> route{"Initial seed?<br/>(PO-3)"}
    route -- yes --> main(["push to main, status: draft"])
    route -- no --> pr(["content PR to main,<br/>SME approves"])
```

- **Initial seed (decision PO-3):** content is pushed directly to `main` as `status: draft`; the site labels it
  "Not yet clinically reviewed". After the seed, every change goes through a content PR ([template](../.github/pull_request_template.md)).
- **One subcategory per push or PR.**

## 2. Sources

- Only ESC (incl. EACVI) and ASE documents for topic guidance; registry rules reject others (`npm run validate:content`). A narrow 2026-12-22 exception permits `prosthetic-primary-study` and `prosthetic-manufacturer-ifu` in the prosthetic catalogue only, with original URL, source limitations, exact model, cohort-specific `setting`, visit, and `studyObservation.reviewStatus: draft`. Show the metric-specific measurement n, group n and implant count separately when reported. Never put these into thresholds or PPM calculation, and never convert an unreviewed cohort into a normal reference range.
- Register each document once in `content/sources/<id>.yaml` with metadata from its **PubMed record** (title, journal,
  DOI, PMID in `notes`). Never type metadata from memory.
- If the PDF you read is a different publication of the same document (JASE vs EHJ-CVI), register the one whose
  **page numbers** you cite and mention the twin in `notes`.
- If the publisher notes that part of a document is replaced (e.g. ASE's note on the 2009 stenosis recommendations
  for mitral stenosis), do not enter that part.
- ESC/EACVI full texts on academic.oup.com cannot be fetched automatically; a person downloads and supplies them.
- Supplied PDFs live in `docs/resources/` on the local machine only: the folder is git-ignored and must never be
  committed (copyright). Documents in it from other societies (ACC/AHA, ISHLT, national societies, journals) are not
  sources and are not entered.

## 3. Reading tables reliably

| Pitfall | What to do |
|---|---|
| Table is an image (only the caption is extracted) | Render the page (`pdftoppm -f N -l N -r 110 -png`) and read the image |
| Minus signs or ≥ / ≤ lost in text extraction (`$` = ≥, `#` = ≤ in some PDFs) | Check the rendered page before entering signed values such as GLS (−18%) |
| Contiguous grades with mixed bounds (`≥ 5.4 to ≤ 5.8`, `> 5.8 to ≤ 6.3`) | Use `minExclusive` / `maxExclusive` on ranges |
| A directional threshold printed as a range of proposed cut-offs (`ΔEROA ≥ 10–13 mm²`) | `operator: range` with `rangeOperator: '>='`; never a bare interval (it reads as a target window) |
| A threshold list where the same parameter appears for different lesions or protocols (mitral mean gradient > 15 / > 18 / > 10 mmHg) | `setting` (lesion · protocol, from the source row) and `interpretation` (the row heading) on every value; the list becomes a Context \| Measurement \| Criterion \| Interpretation table. Write "not specified" when the source gives no lesion or protocol; never infer one. Keep footnotes for nuance only |
| Values that only make sense with a qualifier not in the schema (e.g. BMI) | Make one block per stratum, named in the block title |
| Same parameter, different methods (TDI vs PW MPI, 3- vs 6-segment strain) | Use separate parameters, or caveats when only one value per cell |
| Strain published as magnitudes | Store as published and add a caveat "Absolute value (magnitude)" |
| Labels that look wrong in the source (e.g. RWT "in cm") | Store correctly typed and add a caveat explaining the source label |
| Ambiguous row label | Do not enter the row; say so in the commit message |

## 4. Modelling a leaf

```yaml
blocks:
  - id: quantitative-grading          # anchor, unique in the topic
    type: grading-table               # grading-table | normal-range-table | threshold-list | criteria-checklist | note | algorithm-reference
    tag: GRADE                        # must fit the type (see content-model.md)
    title: Quantitative grading of chronic MR
    grades: ["Mild", "Moderate", "Severe"]   # least to most severe, as printed
    values:
      - parameter: eroa
        context: grading
        grade: Severe
        operator: ">="
        value: 0.40                   # exactly as published (0.40 stays 0.40)
        unit: cm²                     # as published; also displayed as published (PO-4)
        modality: Echo                # Echo | CT | CMR
        population: { ageGroup: adult }
        caveats: ["May be lower in secondary MR with an elliptical regurgitant orifice."]
        citation: { source: ase-2017-native-regurgitation, locator: { table: "8", page: "332" } }
```

- **Locators** are strings (`"8"`, `"6.2.1"`, `"e45"`), so `1.10` is never read as `1.1`.
- **Population:** always `ageGroup`; add `sex`, `ageBand` (with the printed `label`), `bsaBand`, `rhythm` when the source does.
- **Notes** are written in your own words, short, and cite where the advice is; never copy paragraphs.
- **Algorithms** (decision PO-11) are `algorithm-reference` blocks with a `flowchart`: the decision logic of the cited
  figure redrawn in Valvia's own format. Read the figure's text layer (vector figures) and check it against the rendered
  page. Model each box as a `step` (leads to `next`), a `decision` (two or more labelled `branches`) or an `outcome`
  (an end). Put criteria lists in `items`, footnotes that belong to a box in `detail`, abbreviations and general
  caveats in `notes`, and the class of recommendation in `recommendationClass` (on a box or a branch), with `levelOfEvidence` (A, B, C) only
  when the source states it for that box or path (a figure that prints only the class gets only the class).
  Declare `ageApplicability: adult` or `paediatric` explicitly on every algorithm block (use `both` only with
  verified shared source eligibility). The age group is independent of TEE/stress modality and society.
  In a mixed-age topic every prose/checklist block must also explicitly declare its supported age; numeric
  blocks use their individual values' ageGroup. Unknown mixed-age applicability is hidden pending review.
  Do not scale adult recommendations to children. Changing age resets all answers.
  Put who the algorithm is for, and whom the source excludes, in `appliesTo` and `exclusions`. Every flowchart is
  shown as an interactive decision tree; after editing, run `npm run gen:algorithm-paths` and check the pathways
  ([algorithms guide](algorithms.md)). When two paths
  meet again, point both at the same node id; the site links back to it ("Continue at 3"). When a box continues
  differently depending on the path that reached it, model it as two nodes. When the same figure belongs on several
  topics, copy the flowchart unchanged: the content check rejects copies that differ. Never copy or trace the
  figure itself.

  ```yaml
  - id: algorithm
    type: algorithm-reference
    ageApplicability: adult
    tag: ALG
    title: Management of severe aortic stenosis (ESC/EACTS 2025, Figure 7)
    citation: { source: esc-eacts-2025-vhd, locator: { figure: '7', page: '4666' } }
    url: https://doi.org/10.1093/eurheartj/ehaf194
    flowchart:
      start: symptoms
      nodes:
        - id: symptoms
          kind: decision
          text: Symptoms?
          branches:
            - { label: 'Yes', to: heart-team }
            - { label: 'No', to: lvef }
        - { id: heart-team, kind: outcome, text: Heart Team evaluation, recommendationClass: I }
        # …
  ```
- **Scores** (e.g. Wilkins) are shown as their definition; Valvia never computes a patient's score.

## 5. Checks before pushing

- `npm run validate:content`: schema, references, allowlist, units, plausibility (monotonic grades, ranges, signs).
  Discrepancies between current sources are listed for information; they are expected and shown side by side.
- `npm run verify`: the full gate, including E2E on the built site.
- Commit message: what was transcribed, from which table and page, anything deliberately not entered and why.
