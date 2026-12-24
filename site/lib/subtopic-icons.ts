// CH-146 expansion. Only local, reviewed SVG fragments may enter this table.
const glyphs = {
  criteria:
    '<rect x="9" y="6" width="30" height="36" rx="4"/><path d="M22 16h10m-10 8h10m-10 8h10M16 16h.1M16 24h.1M16 32h.1"/>',
  scalpel: '<path d="m6 33 14-14 9 9-7 7Q15 42 5 41Z"/><path d="m23 22 16-16a3 3 0 0 1 4 4L27 26M11 37l9-9"/>',
  sector:
    '<path class="ci-soft" d="M24 7 4 34a32 32 0 0 0 40 0Z"/><path d="M16 24a14 14 0 0 0 16 0M11 30a22 22 0 0 0 26 0"/>',
  dimensions: '<path d="M6 10v28m36-28v28M12 24h24m-6-6 6 6-6 6m-12-12-6 6 6 6"/>',
  aorta: '<path d="M8 41V22a16 16 0 0 1 32 0v9m-22 10V22a6 6 0 0 1 12 0v9m-15-22-3-5m13 2V3m9 7 4-5"/>',
  ventricleDot: '<circle class="ci-soft" cx="24" cy="30" r="5"/><path d="M10 8v16q0 17 14 17t14-17V8"/>',
  appendage: '<path class="ci-soft" d="M7 38V21Q7 9 19 9h20l-7 11 8 7-17 2v9"/>',
  appendageDot: '<circle class="ci-soft" cx="19" cy="19" r="4"/><path d="M7 38V21Q7 9 19 9h20l-7 11 8 7-17 2v9"/>',
  masses:
    '<circle class="ci-soft" cx="16" cy="18" r="10"/><circle cx="35" cy="15" r="5"/><circle class="ci-soft" cx="30" cy="34" r="8"/>',
  plaque: '<path class="ci-soft" d="M5 12h38M5 36h38M9 35Q21 10 34 35Z"/>',
  calendar: '<rect x="6" y="9" width="36" height="32" rx="4"/><path d="M15 5v9M33 5v9M6 20h36M15 28h5m8 0h5m-18 6h5"/>',
  book: '<path class="ci-soft" d="M24 13Q15 6 5 10v28q10-4 19 2 9-6 19-2V10Q33 6 24 13v27"/>',
  bands: '<path d="M6 9h36v30H6ZM18 9v30M30 9v30M6 24h36"/>',
  wall: '<path d="M10 7v17a14 16 0 0 0 28 0V7M17 7v17q0 9 7 9t7-9V7M10 15h7m14 0h7"/>',
  volumes: '<circle class="ci-soft" cx="17" cy="24" r="12"/><circle cx="36" cy="24" r="6"/>',
  rhythm: '<path d="M4 25h9l5-13 8 25 6-18 4 6h8"/>',
  layers: '<path class="ci-soft" d="M5 15 24 5l19 10-19 10ZM5 24l19 10 19-10M5 33l19 10 19-10"/>',
  mesh: '<path d="M8 8v32h32M9 31l22-22M9 19 19 9M9 40 40 9M21 40l19-19M10 11l29 29M9 23l17 17"/>',
  gauge:
    '<circle class="ci-soft" cx="24" cy="30" r="3"/><path d="M6 36a20 20 0 1 1 36 0M24 30l10-13M10 25h3m11-15v4m14 11h2"/>',
  athlete:
    '<circle class="ci-soft" cx="26" cy="7" r="4"/><path d="M8 22l9-8 12 5 10-6M24 18l-6 10 12 3 6 11M18 28l-5 9H5"/>',
  pump: '<circle class="ci-soft" cx="24" cy="24" r="13"/><path d="M4 6h20v5m0 26v5h20M24 24l-6-6m6 6 8-2m-8 2-2 8"/>',
  dna: '<path d="M12 5c0 20 24 18 24 38M36 5c0 20-24 18-24 38M13 10h22M17 17h14m-14 14h14m-18 7h22"/>',
  narrow: '<path d="M5 7h7q12 17 24 0h7M5 41h7q12-17 24 0h7M6 24h36"/>',
  flag: '<path class="ci-soft" d="M10 43V7q8-5 15 0t14 0v18q-7 5-14 0t-15 0"/>',
  lv: '<rect x="6" y="6" width="36" height="36" rx="10"/><circle class="ci-soft" cx="32" cy="32" r="4"/><path d="M24 6v36M6 24h36"/>',
  la: '<rect x="6" y="6" width="36" height="36" rx="10"/><circle class="ci-soft" cx="32" cy="16" r="4"/><path d="M24 6v36M6 24h36"/>',
  rv: '<rect x="6" y="6" width="36" height="36" rx="10"/><circle class="ci-soft" cx="16" cy="32" r="4"/><path d="M24 6v36M6 24h36"/>',
  ra: '<rect x="6" y="6" width="36" height="36" rx="10"/><circle class="ci-soft" cx="16" cy="16" r="4"/><path d="M24 6v36M6 24h36"/>',
  bubbles:
    '<circle class="ci-soft" cx="14" cy="32" r="8"/><circle class="ci-soft" cx="31" cy="15" r="9"/><circle class="ci-soft" cx="36" cy="35" r="4"/><circle class="ci-soft" cx="11" cy="10" r="3"/>',
  vessel: '<path d="M16 5v38M32 5v38M4 24h8l-4-4m4 4-4 4m36-4h-8l4-4m-4 4 4 4"/>',
  strain: '<path d="M5 13h38M5 23q19 28 38 0M14 13v17m20-17v17M24 13v24"/>',
  contract: '<path d="M4 24h11l-5-5m5 5-5 5M44 24H33l5-5m-5 5 5 5M20 12v24m8-24v24"/>',
  septum: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M24 6v12m0 12v12"/>',
  flap: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M20 6v23m8-10v23"/>',
  patch: '<path class="ci-soft" d="M6 24 24 6l18 18-18 18Z"/><path d="M11 15l7 6m12 6 7 6M15 11l6 7m6 12 6 7"/>',
  crossing: '<path d="M8 41V31Q8 24 24 24T40 17V7M8 7v8q0 4 6 5m20 8q6 1 6 6v7M3 12l5-5 5 5m22 0 5-5 5 5"/>',
  outlet: '<path d="M7 8v17q0 16 15 16t15-16V8m-8 8 8-8 7 8M7 19h12v10"/>',
  wave: '<path d="M4 39h40M5 32q5 0 9-25 4 25 10 25t10-13q3 13 9 13"/>',
  grades: '<path d="M6 38h12V27h12V16h12V8"/>',
  people:
    '<circle class="ci-soft" cx="17" cy="15" r="7"/><circle class="ci-soft" cx="34" cy="17" r="5"/><path d="M6 39q0-12 11-12t11 12m2-12q11 0 11 12"/>',
  exercise:
    '<circle class="ci-soft" cx="12" cy="33" r="8"/><circle class="ci-soft" cx="36" cy="33" r="8"/><path d="M13 33l7-15 8 15H13m15 0 7-20h-7M15 13h8m-3 5h13"/>',
  heart: '<path class="ci-soft" d="M24 41Q5 27 5 16C5 5 18 3 24 13 30 3 43 5 43 16Q43 27 24 41Z"/>',
  cradle: '<circle class="ci-soft" cx="17" cy="15" r="6"/><path d="M5 24h38Q40 38 24 38T5 24ZM15 38l-4 5m22-5 4 5"/>',
  droplet: '<path class="ci-soft" d="M24 5Q10 22 10 29a14 14 0 0 0 28 0Q38 22 24 5ZM17 30q1 5 6 6"/>',
  compress: '<circle class="ci-soft" cx="24" cy="24" r="8"/><path d="M3 24h10l-5-5m5 5-5 5m37-5H35l5-5m-5 5 5 5"/>',
  spark: '<path class="ci-soft" d="M24 4q2 18 20 20-18 2-20 20Q22 26 4 24 22 22 24 4Z"/>',
  lookup: '<circle class="ci-soft" cx="19" cy="19" r="14"/><path d="M28 28l14 14M13 15h12m-12 7h8"/>',
  ringA: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M16 33l8-18 8 18m-13-6h10"/>',
  ringM: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M15 33V15l9 12 9-12v18"/>',
  clipM:
    '<rect x="9" y="8" width="30" height="32" rx="6"/><path d="M5 6v12m38-12v12"/><path d="M15 33V15l9 12 9-12v18"/>',
  ringT: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M15 15h18m-9 0v18"/>',
  clipT: '<rect x="9" y="8" width="30" height="32" rx="6"/><path d="M5 6v12m38-12v12"/><path d="M15 15h18m-9 0v18"/>',
  ringP: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M18 33V15h8a6 6 0 0 1 0 12h-8"/>',
  pair: '<circle class="ci-soft" cx="17" cy="24" r="13"/><circle class="ci-soft" cx="31" cy="24" r="13"/>',
  repair: '<path d="M7 23l12 10h10l12-10M18 9v14l6 6 6-6V9"/>',
  inspect: '<circle class="ci-soft" cx="21" cy="21" r="15"/><path d="M31 31l11 11M21 21V10m0 11-10 6m10-6 10 6"/>',
  fit: '<circle class="ci-soft" cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="9"/>',
  returnFlow: '<path d="M7 14h22a10 10 0 0 1 0 20H8m8-8-8 8 8 8"/>',
  coupling: '<path d="M19 29 29 19M17 20l-8 8a8 8 0 0 0 11 11l8-8m3-3 8-8A8 8 0 0 0 28 9l-8 8"/>',
  ruler: '<path class="ci-soft" d="M5 32 32 5l11 11-27 27ZM12 25l5 5m2-12 4 4m3-11 5 5"/>',
  formula: '<path d="M35 9q-10-9-13 5l-5 21q-2 10-10 5m5-20h19m-4 10 13 12m-13 0 13-12"/>',
  sources: '<rect x="14" y="5" width="27" height="32" rx="4"/><path d="M9 13H5v30h28M20 15h13M20 23h13M20 31h8"/>',
  infusion: '<rect x="13" y="8" width="22" height="24" rx="4"/><path d="M24 3v5m0 24v4q0 6 7 6h6M13 21h22"/>',
  valve: '<circle class="ci-soft" cx="24" cy="24" r="18"/><path d="M24 24V6m0 18L9 33m15-9 15 9"/>',
  implant: '<path d="M12 6q6 18 0 36h24Q30 24 36 6ZM14 13l18 22m2-22L16 35"/>',
  clip: '<path d="M7 8v16l17 17 17-17V8M17 8v13l7 7 7-7V8"/>',
  screening: '<circle class="ci-soft" cx="24" cy="24" r="9"/><path d="M6 17V6h11m14 0h11v11m0 14v11H31m-14 0H6V31"/>',
  microbe:
    '<circle class="ci-soft" cx="24" cy="24" r="13"/><path d="M24 4v7m0 26v7M4 24h7m26 0h7M10 10l5 5m18 18 5 5M10 38l5-5m18-18 5-5M20 20h.2M28 25h.2M20 29h.2"/>',
  branches: '<path d="M24 41V27L9 12m0 10V12h10M24 27l15-15m-10 0h10v10"/>',
  compare: '<path d="M6 15h36m-8-8 8 8-8 8M42 33H6m8-8-8 8 8 8"/>',
  scan: '<circle class="ci-soft" cx="24" cy="21" r="17"/><path d="M6 40h36M10 26h28M24 13v6"/>',
  beads:
    '<circle cx="24" cy="24" r="18"/><circle class="ci-soft" cx="15" cy="27" r="4"/><circle class="ci-soft" cx="25" cy="33" r="4"/><circle class="ci-soft" cx="33" cy="24" r="4"/>',
  hinge: '<circle class="ci-soft" cx="24" cy="24" r="6"/><path d="M5 10l14 11m10 6 14 11M24 6v9m0 18v9"/>',
  balloon: '<rect x="14" y="10" width="20" height="28" rx="10"/><path d="M24 3v7m0 28v7"/>',
} as const;

type Glyph = keyof typeof glyphs;
const directories: readonly (readonly [string, readonly (readonly [string, Glyph])[]])[] = [
  [
    'aortic-disease',
    [
      ['normal-aortic-dimensions', 'dimensions'],
      ['acute-aortic-syndromes', 'aorta'],
    ],
  ],
  [
    'cardiac-masses-and-embolic-sources',
    [
      ['lv-thrombus', 'ventricleDot'],
      ['la-laa-thrombus', 'appendageDot'],
      ['cardiac-masses', 'masses'],
      ['aortic-atheroma-grading', 'plaque'],
    ],
  ],
  [
    'cardio-oncology',
    [
      ['baseline-and-surveillance-echo-parameters', 'calendar'],
      ['ctrcd-definitions', 'book'],
    ],
  ],
  [
    'cardiomyopathies-and-heart-failure',
    [
      ['heart-failure-lvef-categories', 'bands'],
      ['hypertrophic-cardiomyopathy', 'wall'],
      ['dilated-non-dilated-lv-cardiomyopathy', 'volumes'],
      ['arrhythmogenic-cardiomyopathy', 'rhythm'],
      ['restrictive-cardiomyopathy-and-amyloidosis', 'layers'],
      ['lv-hypertrabeculation', 'mesh'],
      ['hypertensive-heart-disease', 'gauge'],
      ['athletes-heart-vs-cardiomyopathy', 'athlete'],
      ['left-ventricular-assist-devices', 'pump'],
      ['genetic-cardiomyopathies-multimodality', 'dna'],
    ],
  ],
  [
    'hypertrophic-cardiomyopathy',
    [
      ['hcm-diagnostic-wall-thickness', 'wall'],
      ['hcm-lvot-obstruction', 'narrow'],
      ['hcm-sudden-death-risk-markers', 'flag'],
      ['hcm-septal-reduction-therapy', 'scalpel'],
    ],
  ],
  [
    'chamber-size-and-function',
    [
      ['left-ventricle', 'lv'],
      ['left-atrium', 'la'],
      ['right-ventricle', 'rv'],
      ['right-atrium', 'ra'],
      ['contrast-echocardiography', 'bubbles'],
      ['inferior-vena-cava-and-ra-pressure-estimation', 'vessel'],
      ['myocardial-deformation', 'strain'],
    ],
  ],
  [
    'left-ventricle',
    [
      ['lv-dimensions-and-volumes', 'dimensions'],
      ['lv-wall-thickness-mass-and-geometry', 'wall'],
      ['lv-global-systolic-function', 'contract'],
    ],
  ],
  [
    'right-ventricle',
    [
      ['rv-dimensions', 'dimensions'],
      ['rv-systolic-function', 'contract'],
    ],
  ],
  [
    'congenital-heart-disease-paediatric-and-adult',
    [
      ['segmental-approach-and-nomenclature', 'layers'],
      ['shunt-quantification', 'formula'],
      ['ventricular-septal-defect', 'lv'],
      ['patent-ductus-arteriosus', 'coupling'],
      ['ebstein-anomaly', 'valve'],
      ['fontan-circulation', 'returnFlow'],
      ['atrioventricular-septal-defect', 'pair'],
      ['single-ventricle-palliation-before-fontan', 'ventricleDot'],
      ['fetal-handover-critical-newborn', 'cradle'],
      ['anomalous-pulmonary-veins', 'vessel'],
      ['congenital-left-heart-obstruction', 'narrow'],
      ['congenital-pulmonary-obstruction', 'ringP'],
      ['double-outlet-and-common-trunk', 'repair'],
      ['congenital-coronary-anomalies', 'inspect'],
      ['heterotaxy-systemic-venous-anomalies', 'people'],
      ['congenital-residual-lesions', 'criteria'],
      ['atrial-septal-defect', 'septum'],
      ['patent-foramen-ovale', 'flap'],
      ['coarctation-of-the-aorta', 'aorta'],
      ['repaired-tetralogy-of-fallot', 'patch'],
      ['transposition', 'crossing'],
      ['eisenmenger-and-chd-associated-pah', 'gauge'],
      ['pulmonary-valve-rvot-lesions', 'outlet'],
    ],
  ],
  [
    'diastolic-function-and-filling-pressures',
    [
      ['diastolic-parameters', 'wave'],
      ['diastolic-dysfunction-grading', 'grades'],
      ['diastolic-special-populations', 'people'],
      ['hfpef-diagnosis', 'criteria'],
      ['diastolic-stress-echocardiography', 'exercise'],
    ],
  ],
  [
    'paediatric-echocardiography',
    [
      ['paediatric-ventricular-function', 'contract'],
      ['paediatric-pulmonary-hypertension', 'gauge'],
      ['paediatric-atrial-inflow-tdi', 'wave'],
      ['paediatric-aortopathy', 'aorta'],
      ['paediatric-coronary-dimensions', 'vessel'],
      ['paediatric-kawasaki-disease', 'spark'],
      ['paediatric-multimodality', 'sector'],
      ['paediatric-platform-strain', 'strain'],
      ['paediatric-mitral-tdi-research', 'hinge'],
      ['preterm-valve-reference', 'valve'],
      ['preterm-arch-reference', 'narrow'],
      ['paediatric-reference-model-selection', 'lookup'],
      ['italian-2017-valve-reference', 'ringA'],
      ['detroit-2008-reference', 'book'],
      ['paediatric-normal-dimensions', 'ruler'],
      ['phn-2017-paediatric-reference', 'sources'],
      ['cantinotti-2014-paediatric-reference', 'bands'],
      ['preterm-lv-reference', 'fit'],
      ['paediatric-quantification-methods', 'dimensions'],
      ['paediatric-cardiomyopathies', 'heart'],
      ['neonatal-targeted-echocardiography', 'cradle'],
    ],
  ],
  [
    'pericardial-disease',
    [
      ['pericardial-effusion', 'droplet'],
      ['cardiac-tamponade', 'compress'],
      ['constriction-vs-restriction', 'layers'],
      ['pericarditis-and-myopericarditis', 'spark'],
    ],
  ],
  [
    'prosthetic-valves-and-valve-interventions',
    [
      ['prosthetic-valve-reference-values', 'lookup'],
      ['prosthetic-aortic-valve', 'ringA'],
      ['prosthetic-mitral-valve', 'ringM'],
      ['prosthetic-tricuspid-and-pulmonary-valves', 'pair'],
      ['after-valve-repair', 'repair'],
      ['bioprosthetic-valve-dysfunction', 'inspect'],
    ],
  ],
  [
    'after-valve-repair',
    [
      ['after-mitral-teer', 'clipM'],
      ['after-tricuspid-teer', 'clipT'],
    ],
  ],
  [
    'prosthetic-aortic-valve',
    [
      ['prosthetic-aortic-valve-obstruction-grading', 'narrow'],
      ['prosthetic-aortic-valve-ppm', 'fit'],
      ['prosthetic-aortic-valve-regurgitation-grading', 'returnFlow'],
    ],
  ],
  [
    'prosthetic-mitral-valve',
    [
      ['prosthetic-mitral-valve-obstruction-grading', 'narrow'],
      ['prosthetic-mitral-valve-regurgitation-grading', 'returnFlow'],
      ['prosthetic-mitral-valve-ppm', 'fit'],
    ],
  ],
  [
    'pulmonary-hypertension-and-right-heart',
    [
      ['paediatric-ph', 'cradle'],
      ['haemodynamic-definitions-of-ph', 'book'],
      ['echo-probability-of-ph', 'sector'],
      ['rv-pa-coupling', 'coupling'],
      ['pa-pressure-and-pvr-estimation', 'gauge'],
      ['exercise-echo-in-ph', 'exercise'],
    ],
  ],
  [
    'reference-and-methodology',
    [
      ['abbreviations-and-glossary', 'book'],
      ['units-and-indexation-conventions', 'ruler'],
      ['key-formulas', 'formula'],
      ['about-the-sources', 'sources'],
    ],
  ],
  ['special-populations', [['athletes', 'athlete']]],
  [
    'stress-echocardiography',
    [
      ['ischaemia-and-viability-criteria', 'rhythm'],
      ['low-flow-as-dobutamine-stress', 'infusion'],
      ['exercise-echo-in-valvular-disease', 'valve'],
      ['diastolic-stress-test', 'wave'],
      ['stress-echo-in-cardiomyopathies-and-heart-failure', 'heart'],
    ],
  ],
  [
    'transoesophageal-echocardiography',
    [
      ['tee-left-atrial-appendage', 'appendage'],
      ['tee-interatrial-septum', 'septum'],
      ['tee-aortic-atheroma', 'plaque'],
      ['tee-after-transcatheter-interventions', 'implant'],
      ['tee-guidance-of-mitral-teer', 'clip'],
      ['tee-screening-before-structural-interventions', 'screening'],
    ],
  ],
  [
    'valvular-heart-disease',
    [
      ['aortic-valve-disease', 'ringA'],
      ['mitral-valve-disease', 'ringM'],
      ['tricuspid-valve-disease', 'ringT'],
      ['pulmonary-valve-disease', 'ringP'],
      ['multiple-and-mixed-valve-disease', 'pair'],
      ['infective-endocarditis', 'microbe'],
      ['rheumatic-heart-disease-criteria', 'criteria'],
    ],
  ],
  [
    'aortic-valve-disease',
    [
      ['aortic-stenosis', 'narrow'],
      ['aortic-regurgitation', 'returnFlow'],
    ],
  ],
  [
    'aortic-regurgitation',
    [
      ['aortic-regurgitation-severity-grading', 'grades'],
      ['aortic-regurgitation-intervention-thresholds', 'scalpel'],
      ['tavi-for-aortic-regurgitation', 'implant'],
    ],
  ],
  [
    'aortic-stenosis',
    [
      ['aortic-stenosis-severity-grading', 'grades'],
      ['classical-low-flow-low-gradient-as', 'infusion'],
      ['paradoxical-low-flow-low-gradient-as', 'branches'],
      ['aortic-stenosis-discordant-grading', 'compare'],
      ['asymptomatic-severe-as', 'flag'],
      ['tavi-imaging', 'scan'],
    ],
  ],
  [
    'infective-endocarditis',
    [
      ['endocarditis-diagnostic-criteria', 'criteria'],
      ['endocarditis-surgical-thresholds', 'scalpel'],
      ['endocarditis-tte-tee-indications', 'sector'],
    ],
  ],
  [
    'mitral-valve-disease',
    [
      ['mitral-regurgitation', 'returnFlow'],
      ['mitral-stenosis', 'narrow'],
      ['mitral-annular-calcification', 'beads'],
    ],
  ],
  [
    'mitral-regurgitation',
    [
      ['mr-mechanism-and-aetiology', 'hinge'],
      ['primary-mr-severity-grading', 'grades'],
      ['primary-mr-intervention-thresholds', 'scalpel'],
      ['ventricular-secondary-mr-severity-grading', 'lv'],
      ['atrial-secondary-mr', 'la'],
      ['secondary-mr-intervention-criteria', 'criteria'],
      ['exercise-echo-in-mr', 'exercise'],
    ],
  ],
  [
    'mitral-stenosis',
    [
      ['rheumatic-ms-severity-grading', 'grades'],
      ['pmc-suitability', 'balloon'],
      ['degenerative-ms', 'beads'],
      ['mitral-stenosis-intervention-thresholds', 'scalpel'],
    ],
  ],
  [
    'pulmonary-valve-disease',
    [
      ['pulmonary-stenosis-grading', 'narrow'],
      ['pulmonary-regurgitation-grading', 'returnFlow'],
    ],
  ],
  [
    'tricuspid-valve-disease',
    [
      ['tr-mechanism', 'hinge'],
      ['tr-severity-grading', 'grades'],
      ['tr-intervention-thresholds', 'scalpel'],
      ['transcatheter-tricuspid-therapy-feasibility', 'implant'],
      ['tricuspid-stenosis-grading', 'narrow'],
    ],
  ],
  [
    'adult-congenital-heart-disease',
    [
      ['achd-circulation-and-stage', 'grades'],
      ['achd-shunts-and-pulmonary-vascular-disease', 'gauge'],
      ['achd-asd-papvc', 'septum'],
      ['achd-vsd-pda-avsd', 'pair'],
      ['achd-bav-left-heart-obstruction', 'valve'],
      ['achd-coarctation', 'aorta'],
      ['achd-pulmonary-valve-and-ebstein', 'outlet'],
      ['achd-repaired-tof-conduits', 'patch'],
      ['achd-systemic-right-ventricle', 'rv'],
      ['achd-arterial-switch-rastelli', 'crossing'],
      ['achd-fontan', 'returnFlow'],
      ['achd-coronaries-cyanosis-eisenmenger', 'vessel'],
      ['achd-transition-rhythm-infection-pregnancy', 'rhythm'],
      ['achd-surveillance', 'calendar'],
    ],
  ],
];

const enabled = new Set<string>();
const drawings = new Map<string, string>();
for (const [parent, children] of directories) {
  if (enabled.has(parent)) throw new Error('Duplicate parent ' + parent);
  enabled.add(parent);
  for (const [id, glyph] of children) {
    if (drawings.has(id)) throw new Error('Duplicate topic ' + id);
    drawings.set(id, glyphs[glyph]);
  }
}

export const SUBTOPIC_PARENTS: ReadonlySet<string> = enabled;
export const SUBTOPIC_ART: ReadonlyMap<string, string> = drawings;

/** An incomplete set cannot produce a mixture of illustrated and ordinary cards. */
export function shouldIllustrateSubtopics(
  topics: readonly { id: string }[],
  enabled: boolean,
  crossCategory: boolean,
  art: ReadonlyMap<string, string> = SUBTOPIC_ART,
): boolean {
  return enabled && !crossCategory && topics.length > 0 && topics.every((topic) => art.has(topic.id));
}
