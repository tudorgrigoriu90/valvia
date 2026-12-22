# December 22 clinical audit – engineering disposition

Purpose: document implementation of Ovi Neacsu's five engineering briefs, reconciliation against existing content, and outstanding clinical review. Audience: clinical SME and maintainer. Updated: 2026-12-22. Baseline: `7822073`. These are **draft, not clinically reviewed**. The user authorised preview deployment with this designation; it is not clinical approval.

| Finding | Implemented / contained | Review focus |
|---|---|---|
| V01 | Formal Class I gate, persistent severe symptoms, stability, <50%, atrial eligibility; Table 7 still separate | Table / recommendation distinction (#52) |
| V02 | Formal transcatheter gate, asymptomatic exclusion, separate concomitant classes, PH caveat | Recommendation Table 9 |
| V03 | Anticoagulation indications and AF context | Section 10.2.2 |
| V04 | Adult ASD operability note; no automatic size-only closure | PH table and congenital applicability |
| V05 | Pre-test safety checklist, separate Impella hazard | Device-team review |
| V06 | NVE/PVE possible and incomplete outcomes | ESC Table 10 |
| V07 | Discordance safe stop; flow-rate reliability gate, equality tension | ASE Figure 17 / ESC Figure 6 |
| V08 | Risk features, incomplete-assessment stop, acute red flags | Tables 7 and 16 |
| V09 | Acute MR/AR entry safeguard before chronic algorithms | Acute mechanisms |
| V10 | Mixed moderate AS/AR topic and contextual notes | ESC mixed-lesion indications |
| V11 | Nuclear imaging pattern, timing and selective WBC use | Prosthetic versus native context |
| V12 | CIED imaging pathway description | ESC Figure 7 |
| V13 | CMR uncertainty and myocardial/pericardial overlap | Table 4 and Section 8 |
| V14 | CT/TOE blind spot and unresolved suspicion | Aortic imaging |
| V15 | ATTR criteria, AL exclusion, uncertainty | Specialist typing |
| V16 | RV regional imaging criteria, CMR and mimics | ARVC criteria |
| V17 | Separate genotype and phenotype, avoid diagnosing overt DCM from variant alone | Inherited disease interpretation |
| V18 | Midventricular terminology and MR-signal caveat | Gradient acquisition |
| V19 | AF source-specific algorithm with missing-data option | ASE Figure 8 |
| V20 | PH source-specific algorithm, indeterminate E/e′ range | ASE Figure 6 |
| V21 | MAC source-specific IVRT algorithm, equality | ASE Figure 4 vs Table 7 |
| V22 | RVSP/PASP assumptions, non-invasive PVR limitations | Right heart 2025 |
| V23 | Paired serial deterioration notes, distinguish mechanism | ESC Table 12 and ASE morphology |
| V24 | Occult MR and continuity/PHT caveats | Prosthetic mitral |
| V25 | 2D PISA EROA removed from TEER-specific grids; independent volume retained | Source broader tables |
| V26 | Loading, leaflet insertion and pre-release assessment | M-TEER |
| V27 | Peak versus change note | Stress prosthetic wording |
| V28 | MR, AR and PR modality-specific CMR methods | Flow assumptions |
| V29 | Expanded peak gradient, unequal-flow and PHT caveats | Display-only formulae |
| V30 | PFO/shunt context; separate total excursion parameter | ASA definition and shunt timing |
| V31 | Neonatal structural/duct-dependent exclusion | Targeted neonatal echo |
| V32 | Stress pattern, overlap and uncertainty | Ischaemia versus prognostic bands |
| V33 | Agent-specific safety before bolus advice | Local product protocol |
| V34 | LAA velocity vs thrombus; delayed CT caveat | Individual evidence contexts |
| V35 | Medial e′, normal thickness not exclusion | Constriction |
| V36 | Atrial-switch baffles | Congenital imaging |
| V37 | BSA/height and RWT equality source tension | Geometry method |
| V38 | LA acquisition and separate filling-pressure question | Chamber quantification |
| V39 | Matched serial aortic measurement | Plane, phase, edges |
| V40 | IVC, RAP and postoperative RV indices | Loading and technique |
| V41 | TS source boundary and rate/respiration | 2009 vs 2025 |
| V42 | Source cohort caveat on existing size-specific A6 rows; no numeric change | Eleid et al. |
| V43 | RF overlap disclosed beside table | ASE Table 8 vs Figure 16 |
| V44 | Consensus scope, prior EF retained | Not a complete HF taxonomy |
| V45 | Morphology in grades and separate embolic risk note | EACVI 2021 |

The June 2016 chamber quantification correction (#10) duplicated the already-applied March RV EDA label correction; only the additional DOI is recorded.

The earlier MVP audit (21 findings) was already addressed in CH-117–134; residual follow-up work is documented in [the follow-up engineering disposition](audit-2026-12-21-followup-disposition.md). The IE timing brief (#36) introduces parallel indications, explicit incomplete review and surveillance without a surgical indication; see [algorithm paths](../algorithm-paths.md). The prosthetic supplemental research is a separate, explicitly draft catalogue channel, not society normal reference values or PPM inputs. Unsupported pooled/ambiguous observations remain excluded.

A Pagefind regression found while running the integrated browser tests was contained: incidental single-letter highlights no longer produce irrelevant results for long unmatched queries; meaningful abbreviations, prefixes and model-size fallback are retained. The integrated site was checked with lint, TypeScript, unit coverage, content validation, static build, search, offline and mobile/desktop browser tests. Nine disclosed source-overlap warnings remain.

Verification is engineering-only. Automated paths and new regression tests cannot resolve clinical source ambiguities, certify every value, or replace the SME review. Keep all modified topics in draft; no review approval is recorded.
