# Content model reference

> **Purpose:** field-by-field reference of the content schemas and how content is validated.
> **Audience:** engineer, Claude Code sessions drafting content, SME (for review context).
> **Last updated:** 2026-12-20 | **Source of truth:** [`/schema`](../schema/README.md) (this page explains it)

## Validation pipeline

```mermaid
flowchart LR
    yaml["content/**/*.yaml"] --> syntax["1 YAML syntax<br/>(YAML 1.2 core, unique keys)"]
    syntax --> schema["2 JSON Schema per file<br/>Ajv 2020, allErrors"]
    schema --> name["file name = id"]
    name --> cross["3 Cross-file integrity<br/>tree, slugs, references"]
    cross --> rules["4 Content rules<br/>source allowlist + supersession<br/>units, modality, plausibility"]
    rules --> out["file:line:column severity rule message"]
```

Every problem names the file, the 1-based line and column of the offending YAML node, and a readable message, e.g.

```
content/topics/primary-mr-grading.yaml:8:13 error schema population must be one of: adult, paediatric, both (got 'neonates')
```

All problems are reported in one run, not only the first. Code: [`core/content/`](../core/content).

Run it with `npm run validate:content` (part of `npm run verify` and CI; in CI problems appear as file annotations).
Errors fail the run; warnings (e.g. ESC association sources pending SME F3) are printed only.

### Cross-file integrity (`core/content/integrity.ts`)

| Rule | Checks |
|---|---|
| `topic-reference` | `parent` and `seeAlso` point to existing topics |
| `topic-cycle` | the parent chain never loops |
| `topic-slug` | slugs are unique among siblings; former slugs are not reused by a sibling |
| `topic-blocks` | only leaf topics have blocks |
| `block-id` | block ids are unique within a topic |
| `value-reference` | values name existing parameters; `zScoreReference` points to a z-score dataset |
| `citation-reference` | every citation (values, criteria, notes, algorithm references) names a registered source |
| `flowchart` | a flowchart's node ids are unique, `start`, `next` and branch targets exist, there are no loops and every node is reachable from `start`; the same source figure redrawn on several topics has identical flowcharts |

References to a file that exists but failed its own validation are not reported twice.
The loader also keeps the exact published text of every number (`published: { value: '0.40' }`) for display.

TypeScript types are generated from the schemas into [`schema/generated/`](../schema/generated) (`npm run gen:types`); see [`schema/README.md`](../schema/README.md) for the change procedure.

## Shared definitions (`common.schema.json`)

| Definition | Rule |
|---|---|
| `id` | lowercase kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`), ≤ 80 chars; stable, never changed or reused |
| `slug` | same format as `id`; may change (old values go to `formerSlugs`) |
| `text` | non-blank single line, ≤ 300 chars |
| `longText` | non-blank, may span lines, ≤ 4000 chars |
| `population` | `adult` · `paediatric` · `both` |
| `wave` | `W1` · `W2` |
| `locatorText` | non-blank single line, ≤ 40 chars; always a string so `1.10` is never read as `1.1` |
| `modality` | `Echo` · `CT` · `CMR` (SME decision 4) |
| `quantity` | physical quantity (`length`, `area`, `velocity-blood`, `velocity-tissue`, `indexed-volume`, `ratio`, …) |
| `unit` | units as published: `1` (dimensionless), `%`, `mm`, `cm`, `mm²`, `cm²`, `mL`, `mL/m²`, `g/m²`, `m/s`, `cm/s`, `mmHg`, `ms`, … (full list in the schema) |
| `citation` | `source` (registered source id) + `locator` with at least one of `table`, `figure`, `section`, `page` (TS-02.3.2) |

| `populationQualifiers` | who a value applies to (TS-02.2.5), see below |

### Population qualifiers (every value)

| Field | Required | Meaning |
|---|---|---|
| `ageGroup` | yes | `adult` or `paediatric` (never both): an adult value is never shown for a child by default |
| `sex` | no | `male` / `female`; omit when the value applies to both |
| `ageBand` | no | `{ min, max, unit: days \| months \| years, label }`, at least one bound; `min` inclusive, `max` exclusive |
| `bsaBand` | no | `{ min, max, label }` in m² (DuBois), at least one bound |
| `rhythm` | no | `sinus` / `atrial-fibrillation`; omit when rhythm-independent |
| `zScoreReference` | no | id of the cited z-score dataset a z-score value refers to (shown as published, never computed) |

```yaml
population:
  ageGroup: adult
  sex: female
  ageBand: { min: 40, max: 60, unit: years, label: 40–59 years }
```

### Value (`$defs/value`, TS-02.2.2)

One published number or range. Values live inside content blocks of leaf topics (TS-02.2.3).

| Field | Required | Meaning |
|---|---|---|
| `parameter` | yes | parameter id |
| `context` | yes | `grading` · `normal-range` · `intervention-threshold` · `feasibility` · `diagnostic-criterion` · `prognostic-marker` |
| `grade` | for grading / feasibility | grade or category as printed (`severe`, `favourable`, …) |
| `operator` | yes | `<` · `<=` · `>` · `>=` · `=` · `range` |
| `value` | unless `range` | the published number (not allowed with `range`) |
| `min`, `max` | with `range` | the published range ends (not allowed otherwise) |
| `rangeOperator` | no (range only) | `<`, `<=`, `>`, `>=` when the source prints a directional threshold as a range of proposed cut-offs (`≥ 10–13 mm²`); shown with the operator before the range and compared as different from the bare interval. Required when a caveat says "Printed as … ≥ 10–13 …" (rule `value-direction`, audit 06) |
| `setting` | no (threshold lists only) | Clinical setting and protocol from the same source row (`Mitral stenosis · exercise (ESE)`); shown in a **Context** column beside the value. Use it when one parameter appears several times with different lesions or protocols (audit 19). Rule `value-columns` rejects it outside a threshold list, where it would not be shown |
| `interpretation` | no (threshold lists only) | What reaching the value indicates, as printed in the source row (`Limited valve compliance or fixed stenosis`); shown in an **Interpretation** column. Same rule as `setting` |
| `minExclusive`, `maxExclusive` | no (range only) | `true` when the source prints `> min` or `< max`; shown as `> 5.8 to ≤ 6.3`. Default: both bounds inclusive, shown as `5.4–5.8` |
| `unit` | yes | unit as published |
| `modality` | yes | `Echo` · `CT` · `CMR`; must be one of the parameter's `modalities` (TS-02.2.6, `core/values/modality.ts`) |
| `technique` | no | `TTE` (default when absent) · `TEE` · `stress`; only with `modality: Echo`. TEE and stress values form their own categories on the site (decision PO-5) |
| `population` | yes | population qualifiers |
| `caveats` | no | footnotes printed with the value |
| `citation` | yes | source + locator |

Numbers are YAML numbers; the loader keeps their exact source text (e.g. `0.40`) for display, so precision is never lost.

```yaml
parameter: eroa
context: grading
grade: severe
operator: ">="
value: 0.40
unit: cm²
modality: Echo
population: { ageGroup: adult }
citation: { source: esc-eacts-2025-vhd, locator: { table: "8" } }
```

Citation example (used by every value):

```yaml
citation:
  source: esc-eacts-2025-vhd
  locator:
    table: "8"
    section: "6.2.1"
```

Shared definitions can be validated on their own with `validateDefinition('citation', yaml)` (`core/content/validate-file.ts`).

## Topic node (`topic.schema.json`, TS-02.1.1)

One file per node: `content/topics/<id>.yaml`. The tree is built from `parent` links.

| Field | Required | Type | Meaning |
|---|---|---|---|
| `id` | yes | `id` | Stable identifier; must equal the file name |
| `ref` | no | dotted number | Taxonomy number for humans (`3.2.1.2`); may change, never in URLs |
| `slug` | yes | `slug` | URL segment |
| `formerSlugs` | no | `slug[]` | Previous slugs → static redirect pages (TS-02.1.3) |
| `formerPaths` | no | relative path[] | Prior full paths after taxonomy moves or consolidation; visible destinations and their descendants redirect; collision with a current topic is rejected. |
| `title` | yes | `text` | Display title |
| `parent` | yes | `id` or `null` | Parent node; `null` for a root category |
| `order` | yes | integer ≥ 0 | Position among siblings |
| `synonyms` | no | `text[]` | Alternative names/abbreviations indexed by search |
| `population` | yes | `population` | Adult, paediatric or both; decides the category (PO-5) of a topic that holds no values. Topics with values take their categories from the values (`technique`, else `ageGroup`) |
| `wave` | yes | `wave` | Delivery wave (sequencing only) |
| `status` | yes | `draft` · `in-review` · `published` | Editorial status; shown on the page (draft = "not yet clinically reviewed") |
| `lastReviewed` | no | date `YYYY-MM-DD` | Date of the last SME review, shown on published pages |
| `seeAlso` | no | `id[]` | Cross-links (→ in the taxonomy). Shown as **See also** on the topic page (visible targets only, never pointer pages). An empty leaf whose cross-link leads to a topic with content becomes a **pointer page** ("Covered under"); it is visible but does not count as content (status, counts, search) (CH-67) |
| `blocks` | no | block[] | Content blocks of a leaf (see below) |

Example:

```yaml
id: primary-mr-grading
ref: 3.2.1.2
slug: severity-grading
title: Primary MR severity grading
parent: primary-mr
order: 1
synonyms: [primary mitral regurgitation, degenerative MR]
population: adult
wave: W1
status: draft
```

## Content blocks (`$defs/block`, TS-02.2.3)

**Anchors and deep links (TS-04.2.3, TS-04.5.1).** Each block renders as a section with `id` = block id, so
`<leaf URL>#<block id>` links to a section. `<leaf URL>#p-<parameter id>` (e.g. `#p-eroa`) links to the first table
row or list item showing that parameter, in page order (`core/navigation/anchors.ts`); the target row is highlighted.
Block ids must therefore never start with `p-`. Topic URLs stay valid after slug renames through redirect pages.

Leaf topics hold `blocks:` in display order. The `type` selects the block shape (Ajv discriminator), so errors only come from the selected shape.

| `type` | Allowed `tag` | Specific fields | Renders as |
|---|---|---|---|
| `grading-table` | GRADE | `grades` (≥ 2, least → most severe), `values` (≥ 1) | Grading table, one column per grade |
| `normal-range-table` | NORM | `values` | Normal-range table (sex/age/BSA columns from population qualifiers) |
| `threshold-list` | INTV · PROG · CRIT | `values` | List of thresholds |
| `criteria-checklist` | FEAS · CRIT | `criteria[]`: `text`, optional `category` (favourable · challenging · unsuitable), optional `values`, `citation` | Checklist |
| `note` | METH · CRIT | `text`, optional `citation` | Paragraph |
| `algorithm-reference` | ALG | `title`, `citation`, optional https `url`, optional `flowchart` | The source algorithm, cited and linked; `flowchart` redraws its decision logic in Valvia's own format (PO-11): `start` plus `step` (`next`), `decision` (`branches` with `label` and `to`) and `outcome` nodes, each with `text` (one line) and optional `detail` (long text), `items`, `recommendationClass` and `levelOfEvidence` (A, B, C); optional `notes` (long text). optional `appliesTo` and `exclusions` (who the algorithm is for). Every flowchart is shown as an interactive decision tree built from the same graph ([algorithms.md](algorithms.md)) |
| `prosthetic-catalogue` | NORM | optional `title`; no values | Entry to the prosthetic valve catalogue (CH-80): the four positions, each opening generated pages position → group → manufacturer → model (size table) built from `content/prosthetics/` |
| `parameter-glossary` | METH | optional `title`; no values | Generated list of every registered parameter (abbreviation, name, synonyms, comparison unit, modalities) from `content/parameters` (CH-61); used by the 14.1 glossary leaf |

Every block has `id` (anchor, unique within the topic), `type`, `tag` and an optional `title`. The `ageApplicability` field (adult, paediatric, both) is explicit on algorithm blocks and mixed-age prose/checklists. Single-age topics otherwise supply the scope; mixed numeric tables/lists use ageGroup from each value. Unknown mixed-age scope fails closed. Age is independent of technique and society; do not mark a shared scope without source verification.

```mermaid
classDiagram
    class TopicNode { id; slug; title; parent; blocks[] }
    class Block { id; type; tag; title }
    class Value { parameter; context; grade; operator; value / min,max; unit; modality }
    class Citation { source; locator }
    TopicNode "1" o-- "*" Block
    Block "1" o-- "*" Value : values / criteria[].values
    Value "1" *-- "1" Citation
    Value "1" *-- "1" PopulationQualifiers
```

```yaml
blocks:
  - id: severity
    type: grading-table
    tag: GRADE
    title: Severity of primary MR
    grades: [mild, moderate, severe]
    values:
      - parameter: eroa
        context: grading
        grade: severe
        operator: ">="
        value: 0.40
        unit: cm²
        modality: Echo
        population: { ageGroup: adult }
        citation: { source: esc-eacts-2025-vhd, locator: { table: "8" } }
```

## Plausibility rules (`core/values/topic-rules.ts`, TS-02.2.4)

Run on every topic after schema validation; they catch transcription errors before the SME review.

| Rule | Checks | Example message |
|---|---|---|
| `value-unit` | published unit belongs to the parameter's quantity | `unit 'mm' is not valid for parameter 'eroa' (area: mm², cm²)` |
| `value-modality` | value modality is one of the parameter's modalities | `modality 'CT' is not listed for parameter 'regurgitant-volume' (Echo, CMR)` |
| `value-sign` | no negative numbers for sizes, velocities, pressures, times (strain/percent may be negative) | `value (-0.1) must not be negative for area` |
| `value-range` | `max` greater than `min` | `max (0.2) must be greater than min (0.4)` |
| `grade-unknown` | grading-table values use one of the table's `grades` | `grade 'torrential' is not one of the table grades: mild, moderate, severe` |
| `grade-monotonic` | per parameter + population + modality + source, thresholds (value, or range min, converted to the parameter unit) only rise or only fall from mild to severe | `eroa thresholds are not monotonic across grades: mild 0.2, moderate 0.5, severe 0.4 (cm²)` |

The monotonic check is skipped for a group that repeats a grade or whose units cannot be compared (e.g. g/m² vs g/m^2.7).

## Discrepancies between sources (`core/discrepancy/`, TS-02.4.1, 100 % coverage)

When ESC/EACVI and ASE (or two current documents) disagree, both values are shown side by side; Valvia never picks one.

```mermaid
flowchart LR
    v["all values of all topics"] --> cur{"source status<br/>= current?"}
    cur -- no --> hist(["history only (TS-02.4.2)"])
    cur -- yes --> grp["group by topic + parameter + context<br/>+ grade + modality + technique + population"]
    grp --> cmp{"≥ 2 sources and<br/>operator or number differs<br/>(in a common unit)?"}
    cmp -- yes --> flag(["Discrepancy: entries side by side<br/>'Differs by society' marker"])
    cmp -- no --> ok(["agreement"])
```

- Numbers are compared after conversion to a common unit, so `40 mm²` and `0.40 cm²` agree; each is shown as published.
- Population qualifiers must match exactly (key order does not matter); different sexes, age bands, modalities or techniques (TTE, TEE, stress) are never compared.
- Values are compared only within one topic: the same parameter has different thresholds for different conditions (e.g. vena contracta in MR vs TR).
- Values from the same source are never compared with each other.
- `npm run validate:content` lists discrepancy groups for information; they are not errors.

## Previous recommendations (`core/history/`, TS-02.4.2, 100 % coverage)

Values cited from a `superseded` or `withdrawn` source are never shown as current (SME decision 3):

- `withoutHistory(block)` removes them from tables, lists and checklists;
- `previousRecommendations(block)` returns them with the source, its year, its status and the **current**
  document at the end of the supersession chain (`currentSuccessor`, cycle-safe).

The leaf page shows them in a collapsed "Previous recommendations" section (TS-04.7.2).

## Parameter (`parameter.schema.json`, TS-02.2.1)

One file per parameter: `content/parameters/<id>.yaml`. Values reference a parameter by id.

| Field | Required | Type | Meaning |
|---|---|---|---|
| `id` | yes | `id` | e.g. `eroa` |
| `name` | yes | `text` | Full name |
| `abbreviation` | no | `text` | Shown in tables, indexed by search |
| `quantity` | yes | `quantity` | Decides the common comparison unit and the units values may use |
| `unit` | yes | `unit` | Common unit for comparisons across sources (lengths mm, areas cm², blood velocities m/s, tissue Doppler cm/s); values display their own published unit (PO-4) |
| `modalities` | yes | `modality[]` (≥ 1) | Modalities in which it is measured |
| `synonyms` | no | `text[]` | Search synonyms |
| `method` | no | `longText` | View / method note and pitfalls |
| `glossaryNote` | no | `longText` | Visible source-attributed context or explicit unit equivalence beside the glossary entry; never a new standalone cutoff |

```yaml
id: eroa
name: Effective regurgitant orifice area
abbreviation: EROA
quantity: area
unit: cm²
modalities: [Echo]
synonyms: [ERO]
method: PISA method, apical 4-chamber zoom; single frame at peak regurgitant velocity.
```

Unit/quantity consistency (e.g. `quantity: area` with `unit: cm²`) is enforced by the unit layer: see [`units.md`](units.md).

## Prosthetic valve (`prosthetic.schema.json`, TS-02.2.8)

One file per model **and position**: `content/prosthetics/<position>-<model>.yaml`. It feeds the prosthetic catalogue on node 4.1
(CH-80, TS-04.7.4: position → bioprosthetic / mechanical / transcatheter → manufacturer → model → size table; `homograft` and
`valved-conduit` are listed under bioprosthetic, entries without `manufacturer` under "Other or not specified"). Values are stored as the source prints them; nothing is
computed for a patient. Entering the ASE 2024 appendix tables waits for publisher permission
([copyright assessment](safety/copyright-assessment.md), CH-51).

| Field | Required | Type | Meaning |
|---|---|---|---|
| `id` | yes | `id` | e.g. `aortic-sapien-3` |
| `name` | yes | `text` | Full name as printed, e.g. `SAPIEN 3`, `Carpentier Edwards Perimount` |
| `manufacturer` | no | `text` | Manufacturer or brand as printed in the source (catalogue grouping, CH-79); omitted for homografts and generic entries |
| `model` | no | `text` | Model without the manufacturer, e.g. `Perimount` |
| `position` | yes | `aortic` · `mitral` · `tricuspid` · `pulmonary` | Implant position |
| `type` | yes | `mechanical` · `bioprosthetic-stented` · `bioprosthetic-stentless` · `homograft` · `valved-conduit` · `transcatheter` | Picker step 2 |
| `typeLabel` | no | `text` | More specific printed type, e.g. `Bileaflet` |
| `aliases` | no | `text[]` | Other names, indexed by search |
| `sizes[]` | yes (≥ 1) | object | `size` (label as printed; plain numbers are mm, e.g. `23`, `16 (#20)`, `12-22`, `All sizes`) and `values[]` (≥ 1) |

Each expected value has `parameter`, `statistic`, `unit`, `modality`, `population`, `citation` and optionally `setting`
(e.g. `valve-in-valve`) and `caveats`. The statistic decides the number fields (schema `if/then`):

| `statistic` | Numbers | Printed as |
|---|---|---|
| `mean-sd` | `mean`, `sd` (≥ 0) | 1.45 ± 0.26 |
| `mean` | `mean` (no SD reported) | 8 |
| `median-iqr` | `median`, `q1`, `q3` | 7 (6–9) |
| `threshold` | `operator` (`<` `<=` `>` `>=`), `value` | < 2.5 |

Rules (`core/prosthetics/rules.ts`, run by the loader): parameter and source exist; unit fits the parameter quantity;
modality fits the parameter; no negative numbers for quantities that cannot be negative; `q1 ≤ median ≤ q3`; each size
label once; within a size, a mean gradient above the peak gradient of the same statistic (rule `gradient-order`, audit 10)
is rejected unless a caveat says the row is "under verification" (the published numbers are never swapped). The loader keeps the published text of every number (`1.40` stays `1.40`).

```yaml
id: aortic-example-valve
name: Example Valve
position: aortic
type: transcatheter
sizes:
  - size: '23'
    values:
      - parameter: eoa
        statistic: mean-sd
        mean: 1.45
        sd: 0.26
        unit: cm²
        modality: Echo
        population: { ageGroup: adult }
        citation: { source: ase-2024-prosthetic, locator: { table: A1 } }
```

## Source document (`source.schema.json`, TS-02.3.1)

One file per source: `content/sources/<id>.yaml`. Every value cites a source id plus a locator.

| Field | Required | Type | Meaning |
|---|---|---|---|
| `id` | yes | `id` | e.g. `esc-eacts-2025-vhd` |
| `title` | yes | `text` | Full title |
| `shortTitle` | no | `text` | Label for source chips |
| `issuers` | yes | acronym[] (≥ 1) | Issuing societies, e.g. `[ESC, EACTS]`, in the order printed on the document; shown as the society badge (below) |
| `type` | yes | enum | `guideline` · `recommendation` · `consensus-statement` · `position-statement` · `focused-update` · `standardized-definitions` · `z-score-dataset` |
| `year` | yes | integer 1990–2100 | Publication year |
| `journal` | no | `text` | Journal |
| `doi` | no | DOI | Without `https://doi.org/` |
| `url` | no | https URL | Landing page |
| `status` | yes | `current` · `superseded` · `withdrawn` | Only `current` sources supply current recommendations |
| `supersededBy` | when superseded | `id` | Successor document |
| `citedBy` | for z-score datasets | `id[]` | Registered ESC/ASE documents citing the dataset |
| `notes` | no | `longText` | Maintainer notes |

### Society badges (`core/values/society.ts`, TS-04.1.3)

Every source chip starts with a badge: the issuers as text (`ESC/EACTS`, `ASE`, `ASE/EACVI`) and a tone colour, so
the badge never relies on colour (NFR-09). Tones: **ESC family** (ESC, EACVI, EAE and other ESC associations), **ASE**,
**joint** (an ESC-family society and ASE; also a double border) and **other** (cited z-score datasets). Screen readers
hear a description such as "Joint document issued by ASE and EACVI". Colours are tokens in `site/styles/global.css`
(≥ 7:1 contrast on the chip in light and dark mode).

### Registry rules (`core/sources/registry-rules.ts`, 100 % coverage)

```mermaid
flowchart TD
    s["source"] --> z{"type = z-score-dataset?"}
    z -- no --> a{"issuers include<br/>ESC, EACVI or ASE?"}
    a -- yes --> ok(["allowed"])
    a -- no --> assoc{"ESC association?<br/>EAPCI, HFA, EHRA, EAPC, ACVC, ACNAP"}
    assoc -- yes --> warn(["warning: pending SME F3"])
    assoc -- no --> err(["error: not an allowed body"])
    z -- yes --> c{"every citedBy is a registered,<br/>allowed, non-dataset document?"}
    c -- yes --> ok
    c -- no --> err2(["error"])
```

Also enforced: unique ids; `supersededBy` only with status `superseded`, must exist, must not be the source itself,
must not be older, and supersession chains must not form cycles; `citedBy` only on z-score datasets.

Example:

```yaml
id: esc-eacts-2025-vhd
title: ESC/EACTS Guidelines for the management of valvular heart disease
shortTitle: ESC/EACTS VHD 2025
issuers: [ESC, EACTS]
type: guideline
year: 2025
journal: European Heart Journal
status: current
```

## Measurement methods (CH-149 pilot)

Separate records in `content/measurements` reference the exact topic, block and parameter through `referenceAssociation`, independently of the standalone Atlas route. See [measurement review workflow](safety/measurement-atlas.md) for schema, evidence, approval digest and publication rules. They never alter clinical reference values.
