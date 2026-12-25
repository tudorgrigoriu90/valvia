/**
 * Category pictograms (CH-110). Valvia's own schematic line drawings, one per top-level category, on a 48 × 48 grid.
 * Strokes use `currentColor`; shapes with class `ci-soft` get a light tint and `ci-cut` the page surface (CSS).
 * Decorative only: the category title always sits next to the pictogram, so it is hidden from assistive technology.
 */

/** SVG markup (children of a 48 × 48 `<svg>`) per top-level topic id. */
export const CATEGORY_ICONS: Readonly<Record<string, string>> = {
  // Parasternal long-axis view: imaging sector, RV, septum, LV cavity, posterior wall, aortic root and LA.
  'chamber-size-and-function':
    '<path d="M24 3 2 30a35 35 0 0 0 44 0Z"/>' +
    '<path d="M11 19h26"/>' +
    '<path class="ci-soft" d="M12 25c0-2.5 3.5-4 8-4h8v8h-8c-4.5 0-8-1.5-8-4Z"/>' +
    '<path d="M11 32h17M29 25h10"/>' +
    '<circle class="ci-soft" cx="34" cy="31" r="3.5"/>',
  // Mitral inflow pulsed-wave Doppler: baseline with the E and A waves.
  'diastolic-function-and-filling-pressures':
    '<path d="M3 36h42"/>' +
    '<path class="ci-soft" d="M7 36q6-34 12 0Z"/>' +
    '<path class="ci-soft" d="M25 36q5-20 10 0Z"/>',
  // Tricuspid aortic valve seen en face, closed: three cusps meeting at the centre.
  'valvular-heart-disease':
    '<circle class="ci-soft" cx="24" cy="24" r="18"/>' +
    '<path d="M24 24V6M24 24 8.4 33M24 24l15.6 9"/>' +
    '<path d="M24 6q-2 9 0 18M8.4 33q8.8-5.4 15.6-9M39.6 33q-7.6-3.6-15.6-9" opacity=".45"/>',
  // Mechanical bileaflet prosthesis: sewing ring and two open leaflets.
  'prosthetic-valves-and-valve-interventions':
    '<circle cx="24" cy="24" r="19"/>' +
    '<circle class="ci-soft" cx="24" cy="24" r="14"/>' +
    '<path d="M21 11l-3 26M27 11l3 26"/>' +
    '<circle cx="19.5" cy="24" r="1.5" fill="currentColor"/>' +
    '<circle cx="28.5" cy="24" r="1.5" fill="currentColor"/>',
  // Short-axis view in pressure overload: dilated RV crescent and the D-shaped LV with a flattened septum.
  'pulmonary-hypertension-and-right-heart':
    '<path class="ci-soft" d="M25 8C9 7 3 16 3 24s6 17 22 16q4-16 0-32Z"/>' +
    '<path d="M25 11.5a13 13 0 1 1 0 25q3.5-12.5 0-25Z"/>',
  // Hypertrophic LV in short axis: thick myocardium around a small cavity.
  'cardiomyopathies-and-heart-failure':
    '<path class="ci-soft" fill-rule="evenodd" d="M24 5a19 19 0 1 1 0 38 19 19 0 0 1 0-38Zm0 13a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/>' +
    '<circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="6"/>',
  // Heart inside the pericardial sac with an effusion between the layers.
  'pericardial-disease':
    '<path class="ci-soft" d="M24 45C6 34 1 22 6 13c4-7 13-7 18-1 5-6 14-6 18 1 5 9 0 21-18 32Z"/>' +
    '<path class="ci-cut" d="M24 37C12 29 9 22 12 16c2.5-4 8.5-4 12 1 3.5-5 9.5-5 12-1 3 6 0 13-12 21Z"/>',
  // Apical four-chamber view with a defect in the atrial septum and the shunt across it.
  'congenital-heart-disease-paediatric-and-adult':
    '<rect class="ci-soft" x="7" y="4" width="34" height="40" rx="15"/>' +
    '<path d="M24 4v24M24 37v7M7 26h34"/>' +
    '<path d="M18 32.5h11m-3-3 3 3-3 3"/>',
  // Rising heart rate on the ECG with an upward arrow: stress.
  'stress-echocardiography': '<path d="M3 30h8l3-8 4 15 4-25 3 18h7"/>' + '<path d="M40 40V10m-5 5 5-5 5 5"/>',
  // Aortic arch with its three head and neck branches.
  'aortic-disease':
    '<path class="ci-soft" d="M12 45V23a12 12 0 0 1 24 0v22h-6V23a6 6 0 0 0-12 0v22Z"/>' +
    '<path d="M18 12 15 3M24 11V2M30 12l3-9"/>',
  // Awareness ribbon next to a heart.
  'cardio-oncology':
    '<path class="ci-soft" d="M12 44 25 24c4-6 3-15-4-15s-8 9-4 15l13 20"/>' +
    '<path d="M38 22c-6-4-8-7-6-10 1.5-2 4-2 6 .5 2-2.5 4.5-2.5 6-.5 2 3 0 6-6 10Z"/>',
  // Cardiac chamber with a pedunculated mass and small emboli leaving it.
  'cardiac-masses-and-embolic-sources':
    '<ellipse cx="24" cy="26" rx="20" ry="16"/>' +
    '<circle class="ci-soft" cx="28" cy="27" r="7"/>' +
    '<path d="M35 27h9"/>' +
    '<circle cx="14" cy="18" r="1.6" fill="currentColor"/><circle cx="10" cy="24" r="1.2" fill="currentColor"/>',
  // Three people of different build: athletes, older adults, pregnancy.
  'special-populations':
    '<circle cx="12" cy="13" r="4"/><path class="ci-soft" d="M5 42V30c0-5 14-5 14 0v12"/>' +
    '<circle cx="25" cy="9" r="4.5"/><path class="ci-soft" d="M17 42V27c0-6 16-6 16 0v15"/>' +
    '<circle cx="38" cy="16" r="3.5"/><path class="ci-soft" d="M32 42V32c0-4 11-4 11 0v10"/>',
  // Open reference book.
  'reference-and-methodology':
    '<path class="ci-soft" d="M24 13C18 9 10 9 4 11v28c6-2 14-2 20 2 6-4 14-4 20-2V11c-6-2-14-2-20 2Z"/>' +
    '<path d="M24 13v28M9 18h9M9 23h9M30 18h9M30 23h9"/>',
  // TEE probe: flexible shaft ending in the transducer tip, with its imaging sector.
  'transoesophageal-echocardiography':
    '<path d="M6 3c0 15 6 24 17 27" stroke-width="3"/>' +
    '<path class="ci-soft" d="M26 31 45 35a20 20 0 0 1-10 11Z"/>' +
    '<circle cx="25" cy="31" r="3" fill="currentColor"/>',
  // Small child with a heart.
  'paediatric-echocardiography':
    '<circle cx="24" cy="13" r="8"/>' +
    '<path class="ci-soft" d="M12 45c0-11 5-17 12-17s12 6 12 17Z"/>' +
    '<path d="M24 41c-4-2.5-5.5-5-4-7 1-1.4 3-1.4 4 .4 1-1.8 3-1.8 4-.4 1.5 2 0 4.5-4 7Z" fill="currentColor"/>',
  'adult-congenital-heart-disease':
    '<path class="ci-soft" d="M24 42C8 32 3 22 7 14c3-6 12-6 17 0 5-6 14-6 17 0 4 8-1 18-17 28Z"/><path d="M15 22h7l5-8 4 15h6"/>',
};

/** Fallback for a category added later without its own pictogram: a heart. */
export const FALLBACK_ICON =
  '<path class="ci-soft" d="M24 42C8 32 3 22 7 14c3.5-6 12-6 17 0 5-6 13.5-6 17 0 4 8-1 18-17 28Z"/>';

/** Pictogram markup for a top-level topic id, or the fallback heart. */
export function categoryIcon(rootId: string): string {
  return CATEGORY_ICONS[rootId] ?? FALLBACK_ICON;
}

/** Shared decorative navigation icon keys; no clinical meaning is encoded. */
const navigationIcons: Readonly<Record<string, string>> = {
  references: 'reference-and-methodology',
  'echo-by-view': 'chamber-size-and-function',
  'valve-interaction-explorer': 'valvular-heart-disease',
  about: 'special-populations',
};
const sectionIcons: Readonly<Record<string, string>> = {
  atlas: '<path d="M24 5 5 32a30 30 0 0 0 38 0Z"/><path d="M12 27h24M12 23v8M36 23v8"/>',
  'minimum-dataset':
    '<rect x="10" y="5" width="28" height="38" rx="3"/><path d="m15 15 3 3 5-6m-8 16 3 3 5-6M27 16h6M27 29h6"/>',
  'echo-pitfalls': '<path d="M24 5 3 42h42Z"/><path d="M24 18v12M24 35v1"/>',
  'discordance-navigator': '<path d="M6 24h13l17-14m-7 0h7v7M19 24l17 14m-7 0h7v-7"/>',
  'multimodality-imaging':
    '<rect x="5" y="8" width="28" height="26" rx="3"/><rect x="15" y="16" width="28" height="26" rx="3" class="ci-soft"/>',
  'guideline-time-machine': '<circle cx="24" cy="24" r="16"/><path d="M24 13v12l8 5M3 9v12h12"/>',
};
export function navigationIcon(id: string): string {
  return sectionIcons[id] ?? CATEGORY_ICONS[navigationIcons[id] ?? id] ?? FALLBACK_ICON;
}
