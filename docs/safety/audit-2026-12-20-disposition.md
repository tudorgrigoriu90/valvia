# Pre-launch audit 2026-12-20: disposition

> **Purpose:** what was done about each finding of the [pre-launch audit](audit-2026-12-20.md) (build `4359f82`),
> which outputs stay gated and what the clinical editor must decide. **Audience:** product owner, SME (clinical
> editor), engineers, Claude Code sessions. **Last updated:** 2026-12-20

**Restore point.** The audited state is commit `4359f82` (`CH-116`). The tag `audit-baseline-2026-12-20` marks it; it
was created in the session but GitHub refused the tag push from the cloud environment, so push it once from a
local clone:

```bash
git fetch origin && git tag -a audit-baseline-2026-12-20 4359f82 -m "Valvia as audited on 2026-12-20, before the audit fixes" && git push origin audit-baseline-2026-12-20
```

Going back to it: `git checkout audit-baseline-2026-12-20` (read-only look) or a revert of the audit commits on `main`.

**Rules followed** (audit "Start here" and CLAUDE.md): one task per push, a failing test per confirmed defect, no
invented medical rules, no silent change of a source value, nothing marked clinically reviewed. Where the clinical
reading is unresolved the path ends in a **safe stop** ("No conclusion from Valvia", CH-117) and the question is
listed below for the clinical editor.

## Disposition per finding

| ID | Finding | Task | Disposition |
|---|---|---|---|
| 01 | Symptomatic severe AS can reach the asymptomatic surveillance outcome | CH-117, CH-118 | **fixed**: the Heart Team branch "Asymptomatic patients only" is offered only after Symptoms? No; changing that answer drops the result; the overview prints the restriction. Unit test: no path starting with symptoms present ends in surveillance; E2E `audit-algorithms.spec.ts` |
| 02 | Tamponade can yield delayed drainage without a stability check; ≥6 vs >6 | CH-119 | **fixed (gated), awaiting clinical review**: a stability question comes first (unstable or unknown → safe stop); the score question separates >6 from ≥2 categories, the 6-point boundary (and >6 from one category), <6 and "not established"; the boundary and a missing score end in safe stops. Only stable + <6 reaches the deferred route. Unit and E2E tests |
| 03 | Primary MR three-marker route loses low-risk and durable-repair conditions | CH-120 | **fixed, awaiting clinical review**: after "at least 3 markers" a question asks for low surgical risk and a likely durable repair (Recommendation Table 6); only Yes gives "Surgical MV repair" Class I with the qualifiers repeated; No or not known continues with the figure's other indications. The LA-dilatation route also asks for low risk at a Heart Valve Centre (else safe stop). Symptomatic and LV routes unchanged. Unit and E2E tests |
| 04 | Asymptomatic AR second LV route omits the low-risk condition | CH-121 | **fixed, awaiting clinical review**: after the second LV threshold group a "Low surgical risk?" question (Recommendation Table 3); only Yes shows "AV surgery may be considered" (Class IIb) and the repair-technique question; No or not known → safe stop. Class I routes unchanged. Unit and E2E tests |
| 05 | HFpEF: no answer for an inconclusive exercise study | CH-122 | **fixed, awaiting clinical review**: answers by modality (exercise echo positive / negative / inconclusive, RHC instead, not performed); inconclusive → RHC with the PCWP criteria (text p. 566, Key Point 5); RHC not performed, inadequate or unresolved → safe stop; an indeterminate resting LAP is offered and leads to exercise testing (p. 556, Key Point 1). Unit and E2E tests. Checked against the ASE PDF fetched from asecho.org in this session |
| 06 | Threshold operators lost in the main display | CH-123 | **fixed**: new `rangeOperator` on range values, shown before the range (`≥ 10–13 mm²`, `< 4–5 %`, `> 18–20 mmHg`, `≥ 20–25 %`) in the table, its accessible text and copied text; compared as different from a bare interval. Validation rule `value-direction` blocks any range whose "Printed as" caveat shows a direction; the scan found a fifth case (classical low-flow low-gradient AS, mean gradient `> 30–40 mmHg`). Unit and E2E tests |
| 07 | H₂FPEF score 2 in two bands | CH-124 | **awaiting clinical review** (flagged): a note right after the score says a total of 2 falls in both printed bands and Valvia gives no single reading for 2; cited wording unchanged |
| 08 | Prosthetic AVR tree: no route for discordant, boundary or unavailable values; VR vs DVI | CH-125 | **fixed, awaiting clinical review**: the contour question and both DVI questions offer a route for discordant, boundary (AT 100 ms, AT/ET 0.37), between-band (e.g. DVI 0.295) or unmeasurable values that ends in a safe stop with the measurement checks and the Table 5 integration rule; both DVI questions explain DVI = the VR rows of the table. Unit test |
| 09 | Indexed EOA split ignores BMI (Table 7) and equality | CH-125 | **fixed (qualified), awaiting clinical review**: the Normal AVR box keeps the figure's wording and adds Table 7 (p. 20) PPM criteria by BMI with their prerequisites, read from the ASE 2024 PDF in this session; high flow needs corroboration |
| 10 | Hancock I mitral 31 and 33 mm: mean gradient above peak | CH-126 | **fixed (flagged), awaiting source verification**: values checked against Table A5 (p. 59) in the ASE 2024 PDF (PG 4 ± 0.86 / MG 4.86 ± 1.69; PG 3 ± 2 / MG 3.87 ± 2); both rows carry an "under verification" caution, values kept as published; validation rule `gradient-order` rejects any other inverted pair of the same statistic without such a caution (no other found). Unit and E2E tests (marker on both rows, not on 27/29 mm) |
| 11 | TR EROA 0.40: table vs outline; Table 12 vs 14 | CH-124 | **awaiting clinical review** (flagged where the reader acts): caveat on the Table 14 severe EROA row and in the quantitation question (do not grade from EROA alone at exactly 0.40 cm²); the note now cites Table 14, the table on the page |
| 12 | Two diastolic stress pages look like duplicates in search | CH-127 | **fixed**: every search result shows the society and year of its cited documents (e.g. "ASE diastolic function & HFpEF 2025" vs "EACVI/ASE stress echo non-ischaemic 2017"); the two page titles name their document and year; they already link to each other (See also). Thresholds not merged. Unit and E2E tests |
| 13 | Diastolic Figure 2 vs Figure 3 boundaries | CH-124 | **partly fixed, awaiting clinical review**: every heading names its figure and question (Figure 2 diagnosis steps, Figure 3 "a separate question" for LAP). The operators could not be checked against the drawn figures (image, not text) |
| 14 | Endocarditis imaging indications modelled as alternatives | CH-128 | **fixed, awaiting clinical review**: after definite IE (Figures 5 and 6) the cardiac indication (paravalvular complications with inconclusive TOE → cardiac CTA, Class I) and the extracardiac question (symptoms → brain and whole-body imaging, Class I; none → Class IIb) are asked one after the other, so both can apply; each keeps its class. Unit test over all four combinations |
| 15 | Cardio-oncology titles and scope; relative vs absolute change | CH-124 | **fixed (scope), Table 3 deferred**: the strain block is titled as a treatment signal, not a CTRCD diagnosis, with "relative change, not percentage points"; a note says the ESC 2022 Table 3 classification is not entered; the children's page is titled by its actual scope (LA volume). Entering Table 3 needs the ESC 2022 PDF |
| 16 | Society filter leaves orphan notes and algorithms | CH-129 | **fixed**: the filter hides whole sections (values, notes, algorithms, citations) and their jump links when every citation is from the other society; sections citing both stay and filter their values; buttons show section counts; an empty page explains itself with a one-click "Show all"; the scope is printed under the buttons. Unit and E2E tests |
| 17 | Three "Covered under" pages lead nowhere in some modes | CH-130 | **fixed**: "Covered under" destinations are never hidden by the category switch and each names the categories its values are for ("Values for: Stress echo"); a category none of them covers gets "No Children values for this topic in Valvia … not substitutes". E2E for the three audited pages |
| 18 | Deep link in another category shows an empty reference area | CH-131 | **fixed**: the category notice carries "Show Stress echo values" (one action per category the page has), which switches category and keeps the anchor; inactive society filter and jump menu are hidden. Population is never changed silently. Marking cross-category recent items and search results is not done (see 19–21). E2E |
| 19 | Stress table: context beside each value | CH-132 | **fixed**: values re-read from EACVI/ASE 2017 Table 2 (p. 109); each row shows Context (lesion · protocol, e.g. "Mitral stenosis · dobutamine (DSE)"), Measurement, Criterion and Interpretation; stacked labelled cards at 360 px; grouped by lesion; title now "Exercise and dobutamine stress echo in valvular disease (MR, MS, AS, AR, prostheses)"; sPAP and the post-repair row say "not specified" where the table gives no lesion or protocol. No number changed. Unit + E2E |
| 20 | Model search ignores the size | CH-133 | **fixed**: "SAPIEN 3 26" / "SAPIEN 3 26 mm" link to the highlighted 26 mm row (`#size-26`) and say "26 mm row"; "SAPIEN 3" asks for no size (generation never read as a size); "SAPIEN 3 21" says "No 21 mm row in this table: all sizes shown" and opens the whole table (pooled rows never substituted); "Mitris 29" names Mitral and opens its row; SAPIEN 3 native and valve-in-valve cohorts have section headers. Source-specific timing for native cohorts not added (not verified). Unit + E2E |
| 21 | Review status should control release scope (release manifest) | CH-134 | **awaiting product-owner decision** (gating) and **partly fixed** (containment): every recommendation class on a draft topic now carries "Not yet clinically reviewed" beside it, in the interactive tree and in the whole algorithm (printable, no-JS). The status page already counts coverage and review separately (108 draft, 0 in review, 0 reviewed). The release manifest needs decision PO-12 below; nothing is hidden until it is taken. E2E |

## Proposal for decision PO-12 (audit 21, product owner)

Every populated topic is `draft` today, so "enable only approved units" would empty the clinical site. Options:

| Option | What readers see | Cost |
|---|---|---|
| **A. Two channels (recommended)** | `valvia-echo.se` serves only topics in a signed release manifest (topic id, content commit, reviewer, review date, source versions); a labelled preview (`/preview/` or a second Pages site) serves all drafts with "Not yet clinically reviewed" | Manifest schema + build filter + second build; the SME signs the first manifest entry per topic in a PR |
| B. One channel, drafts gated by kind | Values and tables stay visible as drafts (as now); algorithm outcomes with a class are hidden on draft topics until reviewed (the safe stop text plus the source link is shown instead) | Small: a build flag per block type |
| C. Keep current behaviour | Drafts visible everywhere with the draft label beside every class (done in CH-134) | None |

Common to A and B: a manifest entry is invalidated when its topic file, a shared parameter or a cited source record changes
after the review date (checked in CI); the footer shows the deployment id separately from the latest clinical change;
reviewer metadata is only ever written by the SME in a PR, never generated.

## Outputs still gated

| Algorithm | Gated output | Until |
|---|---|---|
| Primary MR (ESC/EACTS 2025 Figure 11) | Class IIa repair for LA dilatation when risk or centre is not established | Clinical editor answers Q3 |
| Prosthetic AVR (ASE 2024 Figure 13) | Any class for discordant, boundary, between-band or unmeasurable AT, AT/ET or DVI | Clinical editor answers Q10 |
| AR (ESC/EACTS 2025 Figure 5) | Class IIb surgery on the second LV route when surgical risk is not low or not known | Clinical editor answers Q4 |
| Cardiac tamponade (ESC 2025 Figure 12) | Any conclusion for unstable or unknown stability, a score of exactly 6 or >6 from one category, and a missing score | Clinical editor answers Q1–Q2 |

## Questions for the clinical editor

1. **Tamponade, Figure 12 (ESC 2025, p. 3977):** the box prints a cumulative triage score **≥6**; the legend considers
   immediate pericardiocentesis at **>6 points from at least two categories**. Which rule governs a score of exactly 6,
   and a score >6 from a single category? (Valvia shows no conclusion for both until answered.)
2. **Tamponade:** confirm the wording for an unstable patient (or unknown stability): which sentence of the treatment
   text should the safe stop quote, and should the tree then point to drainage? Valvia added the stability question
   as its own safety check; it is not a box of the figure.
3. **Primary MR, Figure 11 / Recommendation Table 6 (ESC/EACTS 2025):** confirm the eligibility questions Valvia
   added (three markers: low surgical risk and durable repair likely; LA dilatation: low risk and Heart Valve Centre),
   and what a high-risk or unknown-risk patient with three markers should be shown (Valvia continues with the AF/SPAP
   and LA questions of the figure).
4. **AR, Figure 5 / Recommendation Table 3 (ESC/EACTS 2025):** confirm the low-surgical-risk question before the Class
   IIb route, and what a patient above the thresholds at higher or unknown risk should be shown (Valvia: safe stop,
   Heart Team review).
5. **HFpEF, Figure 9 (ASE 2025):** confirm the two additions taken from the text rather than the figure: inconclusive
   exercise echo → RHC (p. 566) and indeterminate resting LAP → diastolic exercise testing (p. 556); and whether a
   negative RHC should read "non-cardiac dyspnoea" as the figure's negative test does.
6. **H₂FPEF (ASE 2025 p. 565):** which band does a total of 2 belong to (low 0–2 or intermediate 2–5)? Check against the
   original score publication.
7. **TR EROA (ASE 2017):** Table 14 (p. 350) grades ≥0.40 cm² as severe; Figure 31 (p. 352) prints >0.4 cm² severe and
   0.2–0.4 cm² moderate. Which governs exactly 0.40 cm²? Is the VC ≥0.7 vs >0.7 difference in Figure 31 real?
8. **Diastolic Figures 2 and 3 (ASE 2025 pp. 553–554):** check the operators of septal/lateral/average e′ and E/e′ in
   both figures against the drawn originals (Valvia transcribed them as printed; the audit noted that 6 / 7 / 6.5 cm/s
   and E/e′ 14 change category between the figures).
9. **Cardio-oncology:** should Valvia add the ESC 2022 Table 3 classification (needs the ESC PDF supplied by a person)?
10. **Prosthetic AVR, Figure 13 (ASE 2024):** confirm the safe stop for discordant or boundary AT / AT/ET and DVI values
    (e.g. AT exactly 100 ms, AT/ET 0.37, DVI 0.295, an early peak with DVI <0.25), and whether the Normal AVR box
    should keep the figure's ">0.85 / <0.85 cm²/m²" lines next to the Table 7 criteria by BMI.
11. **Hancock I mitral 31 / 33 mm (ASE 2024 Table A5):** the printed mean gradient exceeds the peak gradient. Check the
    primary cohorts or a correction; until then the rows stay as published with a caution.
12. **Endocarditis, ESC 2023 Figures 5 and 6:** confirm that the paravalvular (cardiac CTA) and extracardiac imaging
    indications after definite IE are independent and may both apply, as Valvia now shows.
