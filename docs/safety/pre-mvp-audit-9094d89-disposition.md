# Pre-MVP clinical audit 9094d89 — engineering disposition

Date: 22 December 2026. Baseline `9094d89`. This is a draft reference release, not clinical adjudication or medical-device validation. The SME authorised implementation and draft deployment. The audit's 22 findings are tracked below. Previously reviewed topics with substantive clinical changes return to draft; publishing an amended topic is not clinical approval. Source ambiguities are explicitly disclosed and must be adjudicated before clinical review labels are restored. Regression cases use synthetic data.

| Ticket | Disposition | Primary evidence |
|---|---|---|
| A01 | Four identical AS Figure 6 instances distinguish concordance, high-mean/low-peak, reverse mismatch, measurement uncertainty and reversible high flow. No false non-severe result on high mean gradient. Both former reviewed pages now draft. | ESC/EACTS 2025 §8.2.1, Figure 6, pp. 4663–64 |
| A02 | Unexplained initial infection selection, early cultures, treatment/source-control uncertainty and culture-negative persistent sepsis are distinguished. | ESC IE 2023 §8.3, Fig. 10, Table 12 |
| A03 | Organism, multiresistance and PVE indications separated; figure/table scope differences labelled. Unconfirmed or susceptible native-valve organism alone does not establish Class I. | ESC IE 2023 Table 12(ii) and Figure 10 |
| A04 | Isolated preventive vegetation route requires qualifying left-sided population, size and low operative risk; no automatic class with unknown/high risk; parallel emergency independent. | ESC IE 2023 Table 12(iii) |
| A05 | MR-attributable AF or resting SPAP >50 gate for the isolated marker IIa pathway, uncertainty retained; three-marker gate remains separate. | ESC/EACTS 2025 Fig. 11, Table 6 |
| A06 | TAVI for severe symptomatic AR requires Heart Team surgical ineligibility and suitable assessed anatomy; unknown/unsuitable anatomy does not select procedure. | ESC/EACTS 2025 §7.4, Fig. 5, Table 3 |
| A07 | Root surgery independently indicated before choice of procedure, valve-sparing suitability/durability and centre expertise assessed. | ESC/EACTS 2025 §7.4, Table 3 |
| A08 | Compatible symptoms/signs, preserved EF and alternative diagnosis assessment gated before HFpEF outcome; rest-only normal PCWP is not exclusion; exercise ambiguity retained. | ASE diastolic 2025 Fig. 9, Tables 1/8, pp. 555–56, 564–66 |
| A09 | Neurological event qualifiers distinguish surgical indication from timing; no fixed unconditional timing after ICH; instability remains emergency escalation. | ESC IE 2023 §10.4, Fig. 11, Table 17 |
| A10 | Symptomatic severe AS exercise contraindication visible both in stress row and symptom decision, plus direct-link safety note even under default adult category. | EACVI/ASE stress echo 2017 p. 119 |
| A11 | Both prosthetic AR/MR integrative pathways gate reliability/discordance, then count; insufficient data stops, comprehensive imaging escalation remains. | ASE prosthetic valves 2024 Figs. 16/21 pp. 23–24, 29–31 |
| A12 | Normal Figure 3 primary markers support normal resting pressure, not automatic normal DF if independent Figure 2 evidence conflicts. | ASE diastolic 2025 Figs. 2/3 pp. 553–55 |
| A13 | Initial gate covers LBBB/RV pacing/CRT and fused E/A; special populations describe limits of septal/average E/e′ and possible lateral support. | ASE diastolic 2025 pp. 560–61 |
| A14 | Tricuspid postimplant ViV/ViR separate strict >10 mmHg observation, procedure/rate/flow/size/baseline context; no extrapolation of surgical ≥9 criterion. | ASE prosthetic valves 2024 Table 19 p. 36, p. 38 |
| A15 | Preimplant and post-bypass septal/shunt assessment; unexplained hypoxaemia after LV unloading cannot exclude unmasked PFO. | ASE LVAD 2024 Table 2, pp. 829–33 |
| A16 | Arterial-switch surveillance includes both ventricles, regional function, outflow/anastomoses, neoaortic valve/root, branch PAs and coronary anatomy; limitations/CT/CMR. | ASE TGA 2016 Table 5 pp. 584, 587–88; Table 8 p. 595; CT pp. 606–07 |
| A17 | HCM exercise BP response limitation, no standalone primary prevention ICD indication in low/intermediate risk; paediatric evidence limitation. | ESC cardiomyopathies 2023 §7.1.5.4 |
| A18 | Residual iASD assessment on both TEE topics; haemodynamic and shunt-direction context, no routine closure or size-only rule. | ASE M-TEER 2026 Fig. 27 pp. 548–49 |
| A19 | LGE and mapping integrated; fibrosis can pseudonormalise T1, normal T1 alone cannot exclude Fabry. | ASE genetic cardiomyopathies 2026 Table 8 p. 1120 |
| A20 | PH comparison identity includes clinical setting; distinct phase-specific PR parameters and phenotype versus probability context. No LVEI-alone assignment of group. | ASE right heart 2025 Table 8 p. 173; ESC/ERS 2022 Table 10 and Fig. 5 |
| A21 | Preserve all printed bands, disclose age-60 overlap, prosthetic MV velocity/EOA overlap and gradient gap, M-TEER common boundaries and strict comparator gaps. | ASE diastolic 2025 Table 5; ASE prosthetic valves 2024 Table 11; ASE M-TEER 2026 Figs. 2/3 |
| A22 | Methodology and assistant-facing source policy disclose supplemental study exception; explicit 30 mm² ÷ 100 = 0.30 cm² equivalence and source class; mixed catalogue cells carry their own visible original source, locator and class, including print. | SME #50, ESC/EACTS 2025 guideline; original prosthetic study/IFU citations |

Additional source verification: ASE 2025 Figure 2 artwork e′ operators are inclusive, while adjacent prose and Table 6 use strict operators; preserve both and disclose equality/clinical integration rather than silently harmonising. LV mass context is supportive, not a stand-alone grade.

## Engineering safeguards and release limits

- Clinical content added or changed is draft. Operational additions are editorial safety gates, not new guideline classes. Independent clinical adjudication is still required, especially the discrepancy between IE Figure 10 and Table 12 and neurological timing under the Endocarditis Team, and AS/diastolic figure-versus-text differences. Do not treat this release as a clinical certification or remove draft labels based on test success.
- The service worker prepares a fresh precache before activation, deletes obsolete Valvia caches, only falls back to the currently active version, and refreshes an older open document once the new version activates. A browser that remains disconnected from the Internet cannot receive a correction; it must reconnect and update before relying on saved material. This does not constitute certification of every device/browser/offline state.
- Regression tests cover the interactive path and static/no-JS routes, direct link visibility, reset/changed answers, source/category filtering, selected print media, stale cache removal and offline navigation. Existing controls remain tested. Original published thresholds and known source boundary overlaps are not replaced with invented interpolations.
- The three reported horizontal-overflow pages reproduced at 390 px. The cause was absolutely positioned visually-hidden labels escaping the scroll container. Positioning the container retains accessible narrow-screen table scroll without expanding the document; browser regression covers all three.
