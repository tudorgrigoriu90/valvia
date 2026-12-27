/**
 * Authoring-time links into the approved Atlas. IDs are stable bookmarks, distinct from the
 * technical view / panel indices used by this release. Several measurements can share one
 * anatomical frame, or even the same Doppler recording. Never infer a target from either.
 */
import { getContent } from './content';
import { approvedAtlas, atlasIndex } from './tte-atlas';

export interface MethodTarget {
  id: string;
  code: string;
  parameter: string;
  label: string;
  /** Required when the same parameter and article cover different valves. */
  topic?: string;
  /** The approved worked example has no corresponding acquisition plate for this technique. */
  noAcquisition?: boolean;
  /** Omit article-wide formulas belonging to a different measurement. */
  suppressFormula?: boolean;
  view?: number;
  panel?: number;
  slot: 'signal' | 'acquisition';
  /** IDs of specific controls within a specialised Atlas document. */
  template?: string[];
  /** Zero-based selections in the approved instructions. Absent means keep all. */
  measure?: number[];
  acquire?: number[];
  checks?: number[];
}

type Spec = Pick<MethodTarget, 'parameter' | 'slot'> & Partial<Omit<MethodTarget, 'code'>>;
type Options = Omit<Spec, 'parameter' | 'slot' | 'template'>;

const image = (parameter: string, view = 0, options: Options = {}): Spec => ({
  parameter,
  slot: 'acquisition',
  view,
  ...options,
});
const trace = (parameter: string, panel = 0, options: Options = {}): Spec => ({
  parameter,
  slot: 'signal',
  panel,
  ...options,
});
const layout = (parameter: string, slot: MethodTarget['slot'], template: string[], options: Options = {}): Spec => ({
  parameter,
  slot,
  template,
  ...options,
});
const linear = (parameter: string, selector: string): Spec =>
  layout(parameter, 'acquisition', [selector, 'measure', 'centred']);
const inflow = (parameter: string, selector: string, options: Options = {}): Spec =>
  layout(parameter, 'signal', ['colour', 'gate', 'measure', selector], options);

const selections: Record<string, Spec[]> = {
  M01: [linear('lvedd', 'edd')],
  M02: [
    image('aortic-root-diameter', 0, { measure: [0, 1] }),
    image('ascending-aorta-diameter', 2, { measure: [0, 1] }),
    image('sinotubular-junction-diameter', 1, { label: 'Sinotubular junction diameter', measure: [0, 1] }),
    image('aortic-annulus-diameter', 3, { label: 'Aortic annulus diameter', measure: [2] }),
  ],
  M03: [image('la-volume-index')],
  M04: [
    image('rv-eda', 0, { measure: [0, 2] }),
    image('rv-esa', 1, { measure: [0, 2] }),
    image('rv-fractional-area-change'),
  ],
  M05: [layout('tapse', 'signal', ['ed', 'line', 'measurement'])],
  M06: [
    inflow('mitral-e-deceleration-time', 'dtE', { id: 'mitral-e-deceleration', label: 'Mitral E deceleration time' }),
    inflow('mitral-e-a-ratio', 'ratio'),
    inflow('mitral-a-velocity', 'peakEA'),
    inflow('mitral-e-velocity', 'peakEA'),
    inflow('mitral-a-duration', 'durA', { label: 'Mitral A-wave duration' }),
  ],
  M07: [
    trace('e-prime-lateral', 1, { acquire: [1], view: 1, measure: [0], checks: [0] }),
    trace('mitral-annular-e-prime', 0, { acquire: [1], view: 0, checks: [0] }),
    trace('e-prime-septal', 0, { acquire: [1], view: 0, measure: [0], checks: [0] }),
  ],
  M08: [linear('lvesd', 'esd')],
  M09: [
    linear('septal-wall-thickness', 'ivs'),
    linear('lv-mass', 'all'),
    linear('posterior-wall-thickness', 'pwd'),
    linear('relative-wall-thickness', 'all'),
  ],
  M10: [
    layout('lvef', 'acquisition', ['ed', 'whole', 'measure']),
    layout('lv-edv', 'acquisition', ['ed', 'whole', 'measure']),
    layout('lv-esv', 'acquisition', ['es', 'whole', 'measure']),
  ],
  M11: [
    image('rv-basal-diameter', 0, { measure: [0] }),
    image('rv-longitudinal-diameter', 2, { measure: [2] }),
    image('rv-mid-diameter', 1, { measure: [1] }),
  ],
  M12: [
    image('ra-area', 2, { measure: [2] }),
    image('ra-major-dimension', 0, { measure: [0] }),
    image('ra-minor-dimension', 1, { measure: [1] }),
    image('ra-volume-index-area-length', 2, { measure: [0, 2, 3] }),
    image('ra-volume-index-disks', 2, { measure: [2, 3] }),
  ],
  M13: [image('lv-eccentricity-index')],
  M14: [image('septal-wall-thickness', 2), image('lvedd'), image('lvesd', 1), image('posterior-wall-thickness', 3)],
  M15: [image('la-diameter')],
  M16: [image('tricuspid-annulus-index'), image('tricuspid-annulus-diameter', 0, { measure: [0] })],
  M17: [image('rv-lv-ratio'), image('rv-lv-basal-ratio', 0, { label: 'RV/LV basal diameter ratio' })],
  M18: [image('rvot-plax-diameter')],
  M19: [trace('tricuspid-annular-s-prime', 0, { acquire: [1] })],
  S01: [
    trace('pulmonary-vein-s-d', 0, { label: 'Pulmonary venous S and D velocities', measure: [0] }),
    trace('pulmonary-vein-ar-velocity', 1, { label: 'Pulmonary venous Ar velocity', measure: [1] }),
    trace('pulmonary-vein-ar-duration', 2, { label: 'Pulmonary venous Ar duration', measure: [1] }),
  ],
  S02: [trace('lvot-vti', 0, { acquire: [1] })],
  S03: [trace('aortic-mean-gradient', 1), trace('aortic-peak-gradient'), trace('av-peak-velocity')],
  S04: [trace('tr-velocity')],
  S05: [trace('lvot-peak-gradient')],
  S06: [trace('midventricular-gradient')],
  S07: [trace('tr-vti', 0, { label: 'TR velocity–time integral' })],
  S08: [trace('descending-aorta-end-diastolic-reversal-velocity', 0, { acquire: [1] })],
  S09: [trace('ivrt', 0, { acquire: [1], id: 'lv-ivrt', label: 'LV isovolumic relaxation time' })],
  S10: [
    trace('rv-mpi', 0, { acquire: [1], label: 'RV myocardial performance index by tissue Doppler' }),
    trace('rv-mpi-tissue-doppler', 0, { acquire: [1] }),
  ],
  S11: [
    trace('tricuspid-e-velocity', 0, { acquire: [1], measure: [0] }),
    trace('tricuspid-e-a-ratio', 0, { acquire: [1], label: 'Tricuspid E/A ratio' }),
  ],
  S12: [
    trace('rvot-acceleration-time', 0, { acquire: [1], measure: [0] }),
    trace('rvot-vti', 1, { acquire: [1], label: 'RVOT velocity–time integral', measure: [1] }),
    trace('rvot-ejection-time', 2, { acquire: [1], label: 'RVOT ejection time', measure: [0] }),
  ],
  S13: [layout('lv-gls', 'acquisition', [])],
  S14: [trace('la-reservoir-strain')],
  S15: [
    trace('pressure-half-time', 0, {
      acquire: [1],
      id: 'mitral-pressure-half-time',
      label: 'Mitral pressure half-time',
      measure: [1, 2],
      checks: [1, 2],
    }),
    trace('mitral-mean-gradient', 1, {
      acquire: [1],
      id: 'mitral-mean-gradient',
      label: 'Mean transmitral gradient',
      measure: [0],
      checks: [0],
    }),
  ],
  S16: [trace('tricuspid-inflow-vti'), trace('tricuspid-mean-gradient')],
  S17: [trace('pulmonary-peak-gradient'), trace('pulmonary-peak-velocity', 0, { measure: [0] })],
  S18: [
    trace('at-et-ratio', 0, { acquire: [2], measure: [1] }),
    trace('prosthetic-acceleration-time', 0, { acquire: [2], measure: [1] }),
    trace('av-peak-velocity', 1, { acquire: [2], label: 'Prosthetic aortic peak velocity', measure: [0] }),
    trace('aortic-mean-gradient', 1, { acquire: [2], label: 'Prosthetic aortic mean gradient', measure: [0] }),
  ],
  S19: [
    trace('mitral-peak-velocity', 0, { measure: [0] }),
    trace('mitral-mean-gradient', 0, { label: 'Prosthetic mitral mean gradient', measure: [0] }),
  ],
  S20: [
    trace('tricuspid-e-velocity', 0, { measure: [0] }),
    trace('tricuspid-mean-gradient', 0, { measure: [0] }),
    trace('prosthetic-tricuspid-vti', 0, { measure: [0] }),
  ],
  S21: [trace('pulmonary-mean-gradient'), trace('pulmonary-peak-velocity')],
  S22: [trace('mr-peak-velocity'), trace('mr-vti', 1, { label: 'MR velocity–time integral' })],
  S23: [
    trace('ar-peak-velocity', 0, { measure: [0] }),
    trace('pressure-half-time', 1, { id: 'ar-pressure-half-time', label: 'Aortic pressure half-time', measure: [0] }),
    trace('ar-vti', 2, { label: 'AR velocity–time integral', measure: [1] }),
  ],
  S24: [
    trace('pr-early-diastolic-velocity', 0, { measure: [0] }),
    trace('pr-end-diastolic-velocity', 1, { measure: [1] }),
  ],
  D01: [
    trace('flow-propagation-velocity', 0, { view: 0, measure: [0, 1], acquire: [0, 1] }),
    trace('e-vp-ratio', 1, { view: 1, measure: [1, 2], acquire: [2, 0, 1] }),
  ],
  D02: [
    trace('pulmonary-vein-d-deceleration-time', 0, {
      acquire: [1],
      suppressFormula: true,
      id: 'pulmonary-vein-d-deceleration',
      label: 'Pulmonary venous D deceleration time',
      measure: [0],
      checks: [1, 2],
    }),
    trace('pulmonary-vein-systolic-filling-fraction', 1, { acquire: [1], measure: [1, 2] }),
  ],
  D03: [trace('ar-a-duration', 0, { acquire: [1] })],
  D04: [
    trace('mitral-e-acceleration-rate', 0, { id: 'mitral-e-acceleration', label: 'Peak acceleration of mitral E' }),
  ],
  D05: [trace('mitral-annular-s-prime-lateral')],
  D06: [
    trace('e-over-e-prime-average'),
    trace('e-over-e-prime-septal', 1, { acquire: [1, 0], suppressFormula: true, view: 1 }),
    trace('e-over-e-prime-lateral', 1, { acquire: [1, 0], suppressFormula: true, view: 2 }),
    trace('e-prime-average', 0, { acquire: [1, 0], suppressFormula: true, view: 1 }),
  ],
  D07: [trace('ivrt-te-e-prime-ratio', 1, { view: 3, measure: [0, 1, 2], acquire: [2, 0, 1] })],
  D08: [trace('e-srivr-ratio')],
  D09: [trace('mitral-e-respiratory-variation')],
  D10: [trace('tricuspid-e-respiratory-variation')],
  D11: [trace('hepatic-vein-expiratory-reversal', 0, { label: 'Hepatic vein expiratory diastolic reversal' })],
  D12: [trace('pericardial-effusion-size')],
  D13: [
    trace('ra-collapse-duration', 0, { label: 'RA collapse duration', measure: [0, 1] }),
    trace('rv-collapse-timing', 1, { suppressFormula: true, label: 'RV collapse timing', measure: [0, 2] }),
  ],
  D14: [
    trace('mitral-annular-e-prime', 0, { label: 'Annulus reversus', measure: [0], acquire: [0], checks: [1] }),
    trace('respiratory-septal-shift', 1, { view: 2, label: 'Respiratory septal shift', measure: [1], acquire: [1] }),
  ],
  F01: [
    trace('stroke-volume-index'),
    trace('lvot-vti', 0, { suppressFormula: true, view: 1, measure: [0] }),
    image('lvot-diameter', 0, { suppressFormula: true, label: 'LVOT diameter', measure: [0], acquire: [0] }),
    trace('stroke-volume', 0, { label: 'Stroke volume by LVOT Doppler' }),
    trace('cardiac-index', 0, { label: 'Cardiac index by LVOT Doppler' }),
  ],
  F02: [
    trace('aortic-valve-area', 2, { acquire: [1, 0], view: 2 }),
    trace('aortic-valve-area-index', 2, { acquire: [1, 0], view: 2 }),
    trace('av-velocity-ratio', 2, { acquire: [1, 0], suppressFormula: true, view: 2 }),
  ],
  F03: [
    trace('aortic-peak-gradient', 0, { measure: [0, 1] }),
    trace('aortic-mean-gradient', 1, { suppressFormula: true, measure: [2] }),
    trace('av-peak-velocity', 0, { suppressFormula: true, measure: [0] }),
  ],
  F05: [
    trace('prosthetic-eoa', 1, { acquire: [2] }),
    trace('eoa-index', 1, { acquire: [2] }),
    trace('av-velocity-ratio', 1, { acquire: [2], label: 'Aortic prosthesis Doppler velocity index' }),
    trace('at-et-ratio', 0, { acquire: [2], suppressFormula: true, measure: [2] }),
    trace('prosthetic-acceleration-time', 0, { acquire: [2], suppressFormula: true, measure: [2] }),
  ],
  F06: [
    trace('prosthetic-mitral-vti-ratio', 0, { measure: [0, 1] }),
    trace('mitral-peak-velocity', 0, { suppressFormula: true, measure: [0, 1] }),
    trace('mitral-peak-gradient', 0, { suppressFormula: true, measure: [0, 1] }),
    trace('mitral-mean-gradient', 0, { suppressFormula: true, measure: [0] }),
    trace('prosthetic-eoa', 0, { measure: [0, 2] }),
    trace('eoa-index', 0, { measure: [0, 2] }),
  ],
  F07: [
    trace('prosthetic-tricuspid-vti', 0, { suppressFormula: true, measure: [0] }),
    trace('prosthetic-tricuspid-vti-ratio'),
    trace('tricuspid-e-velocity', 0, { suppressFormula: true, measure: [0] }),
    trace('tricuspid-mean-gradient', 0, { suppressFormula: true, measure: [0] }),
  ],
  F08: [
    trace('prosthetic-pulmonary-acceleration-time', 1, { measure: [1] }),
    image('prosthetic-rvot-mean-gradient', 2, {
      label: 'Prosthetic RVOT gradient localisation',
      measure: [0],
      acquire: [0],
    }),
    trace('pulmonary-mean-gradient', 0, { measure: [0] }),
    trace('pulmonary-peak-gradient', 0, { measure: [0] }),
    trace('pulmonary-peak-velocity', 0, { measure: [0] }),
  ],
  F10: [
    trace('lvad-outflow-sd-ratio', 1, { acquire: [1], measure: [0] }),
    trace('lvad-outflow-diastolic-acceleration', 2, { acquire: [1], measure: [1] }),
  ],
  F11: [image('av-velocity-ratio'), image('prosthetic-eoa')],
  V01: [
    image('pisa-radius', 0, { suppressFormula: true, panel: 0, label: 'MR PISA radius', measure: [0] }),
    trace('eroa', 0, { label: 'Mitral EROA by PISA', measure: [0, 1] }),
    trace('regurgitant-volume', 2, {
      view: 1,
      label: 'Mitral regurgitant volume by PISA',
      measure: [0, 1, 2],
      acquire: [2, 0, 1],
    }),
  ],
  V02: [
    image('pisa-radius', 0, { suppressFormula: true, panel: 0, label: 'TR PISA radius', measure: [0] }),
    trace('eroa', 0, { label: 'Tricuspid EROA by PISA', measure: [0, 1] }),
    trace('regurgitant-volume', 2, {
      view: 1,
      label: 'Tricuspid regurgitant volume by PISA',
      measure: [0, 1, 2],
      acquire: [2, 0, 1],
    }),
  ],
  V03: [
    trace('eroa', 0, { label: 'Aortic EROA by PISA', measure: [0, 1] }),
    trace('regurgitant-volume', 2, {
      view: 1,
      label: 'Aortic regurgitant volume by PISA',
      measure: [0, 1, 2],
      acquire: [2, 0, 1],
    }),
  ],
  V04: [trace('eroa-increase-with-exercise')],
  V05: [
    trace('vena-contracta-width', 0, { measure: [0], label: 'Mitral vena contracta width' }),
    trace('vena-contracta-area', 1, { measure: [1], label: 'Mitral vena contracta area', acquire: [2], checks: [1] }),
  ],
  V06: [
    trace('vena-contracta-width', 0, { measure: [0], label: 'Tricuspid vena contracta width' }),
    trace('vena-contracta-area', 1, {
      measure: [1],
      label: 'Tricuspid vena contracta area',
      acquire: [2],
      checks: [1],
    }),
  ],
  V07: [image('mr-jet-length')],
  V08: [trace('mitral-lvot-vti-ratio')],
  V09: [trace('tricuspid-valve-area')],
  V10: [
    trace('pr-index', 0, { measure: [0], checks: [1] }),
    trace('pr-deceleration-time', 2, { suppressFormula: true, measure: [2], checks: [2, 0] }),
    trace('pressure-half-time', 1, {
      id: 'pr-pressure-half-time',
      label: 'Pulmonary pressure half-time',
      measure: [1],
    }),
  ],
  V11: [trace('branch-pa-flow-reversal', 0, { label: 'Branch pulmonary artery flow reversal' })],
  V12: [image('mitral-annulus-ap-diameter')],
  V13: [trace('mitral-leaflet-displacement')],
  V14: [image('mitral-tenting-area-index')],
  V15: [image('mitral-valve-area', 0, { id: 'mitral-planimetry', label: 'Mitral valve area by planimetry' })],
  // Width and vena contracta share PLAX frame 01A. Area needs the downstream worked
  // section, since view 2 by itself is a valve-level orientation image.
  V16: [
    image('vena-contracta-width', 0, {
      suppressFormula: true,
      id: 'ar-vena-contracta',
      label: 'Aortic vena contracta width',
      checks: [1, 0],
      measure: [0],
      acquire: [0],
    }),
    image('ar-jet-width-to-lvot-width', 1, {
      id: 'ar-jet-width-lvot',
      label: 'AR jet width / LVOT width',
      panel: 0,
      measure: [1],
      acquire: [0],
    }),
    trace('ar-jet-area-to-lvot-area', 1, {
      id: 'ar-jet-area-lvot',
      label: 'AR jet area / LVOT area',
      view: 2,
      measure: [2],
      acquire: [1],
    }),
  ],
  V17: [trace('pvl-circumferential-extent', 0, { acquire: [1] })],
  V18: [trace('colour-jet-area')],
  V19: [
    trace('pr-jet-width-to-annulus', 0, { view: 0, label: 'Native PR jet width / annulus' }),
    trace('pr-jet-width-percent-annulus', 1, { view: 1, label: 'Prosthetic PR jet width / annulus' }),
  ],
  V20: [
    trace('vena-contracta-width', 0, { measure: [0, 1] }),
    trace('colour-jet-area', 2, { measure: [0, 2] }),
    trace('pisa-radius', 1, { measure: [0, 1] }),
  ],
  V21: [trace('vena-contracta-width', 0, { view: 1 }), trace('pisa-radius', 1, { view: 1 })],
  V22: [
    trace('vena-contracta-width', 1, { measure: [0, 1] }),
    trace('ar-jet-width-to-lvot-width', 0, { measure: [0, 1] }),
    trace('vena-contracta-area', 2, { measure: [0, 2] }),
  ],
  V23: [
    trace('regurgitant-fraction'),
    trace('regurgitant-volume', 0, { label: 'Mitral regurgitant volume by stroke volumes' }),
  ],
  V24: [
    trace('regurgitant-fraction'),
    trace('regurgitant-volume', 0, { label: 'Tricuspid regurgitant volume by stroke volumes' }),
  ],
  V25: [
    trace('regurgitant-fraction'),
    trace('regurgitant-volume', 0, { label: 'Aortic regurgitant volume by stroke volumes' }),
  ],
  V26: [trace('regurgitant-fraction')],
  V27: [
    trace('regurgitant-volume', 1, {
      topic: 'after-mitral-teer',
      view: 0,
      measure: [1],
      label: 'Residual mitral regurgitant volume after TEER',
    }),
    trace('regurgitant-fraction', 1, {
      topic: 'after-mitral-teer',
      view: 0,
      measure: [1],
      label: 'Residual mitral regurgitant fraction after TEER',
    }),
    image('vena-contracta-width', 0, {
      id: 'mitral-teer-vena-contracta',
      topic: 'after-mitral-teer',
      label: 'Vena contracta after mitral TEER',
      measure: [0, 3],
    }),
    image('vena-contracta-width', 1, {
      id: 'tricuspid-teer-vena-contracta',
      topic: 'after-tricuspid-teer',
      label: 'Vena contracta after tricuspid TEER',
      measure: [0, 3],
    }),
  ],
  V28: [trace('pulmonary-venous-flow-reversal', 0, { label: 'Pulmonary venous systolic flow reversal' })],
  V29: [trace('hepatic-venous-flow-reversal', 0, { label: 'Hepatic venous systolic flow reversal' })],
  V30: [trace('anterior-mitral-leaflet-thickness', 0, { label: 'Anterior mitral leaflet thickness' })],
  V31: [trace('wilkins-score', 0, { label: 'Wilkins mitral morphology score' })],
  L01: [
    image('lv-fractional-shortening', 0, { measure: [0] }),
    image('lvedd-index', 0, { measure: [1] }),
    image('lvesd-index', 1, { measure: [1] }),
  ],
  L02: [
    image('lv-mass', 0, { measure: [0] }),
    image('lv-mass-index', 0, { measure: [0, 1] }),
    image('lv-mass-height-index', 0, { measure: [0, 1] }),
    image('relative-wall-thickness', 0, { suppressFormula: true, measure: [2] }),
    image('posterior-wall-thickness', 0, { suppressFormula: true }),
    image('septal-wall-thickness', 0, { suppressFormula: true }),
  ],
  L03: [image('lv-mass-index-3d')],
  L04: [
    image('lv-edv-index', 0, { measure: [0] }),
    image('lv-esv-index', 1, { measure: [0] }),
    image('lvef-decrease-from-baseline'),
    image('lv-edv', 0, { measure: [0] }),
    image('lv-esv', 1, { measure: [0] }),
    image('lvef'),
  ],
  L05: [image('max-lv-wall-thickness')],
  L06: [image('compacted-layer-thickness', 1)],
  L07: [trace('nonvisualised-lv-segments')],
  L08: [trace('apical-sparing-ratio')],
  L09: [image('gls-relative-decline'), image('lv-gls', 0, { suppressFormula: true })],
  L10: [image('vegetation-length'), image('vegetation-size')],
  R01: [image('rv-basal-diameter-index'), image('rv-mid-diameter-index', 1)],
  R02: [image('rv-eda'), image('rv-esa', 1), image('rv-eda-index'), image('rv-esa-index', 1)],
  // Both reference entries concern basal dimensions. Paired areas are a distinct option.
  R03: [
    image('rv-lv-ratio', 1, { measure: [1] }),
    image('rv-lv-basal-ratio', 1, { measure: [1], label: 'RV/LV basal diameter ratio' }),
    image('rv-lv-area-ratio', 0, { measure: [0], label: 'RV/LV area ratio' }),
  ],
  R04: [image('rv-wall-thickness')],
  R05: [image('rvot-proximal-diameter'), image('rvot-distal-diameter', 1)],
  R06: [image('pa-diameter')],
  R07: [image('ivc-diameter', 0, { measure: [0] }), trace('ivc-collapse', 0, { view: 1, measure: [0] }), trace('rap')],
  R08: [
    trace('rv-mpi-pulsed-doppler', 0, { measure: [0, 1, 2] }),
    trace('rv-mpi', 0, { label: 'RV myocardial performance index by PW Doppler', measure: [0, 1, 2] }),
  ],
  R09: [
    trace('rvsp', 0, { measure: [0, 1] }),
    trace('spap', 0, { id: 'estimated-spap', label: 'Systolic pulmonary artery pressure', measure: [0, 1, 2] }),
    trace('tr-velocity', 0, { suppressFormula: true, measure: [0], acquire: [0, 1] }),
    trace('rap', 1, { suppressFormula: true, view: 4, acquire: [2], measure: [1] }),
  ],
  R10: [trace('tapse-pasp-ratio', 0, { measure: [0, 1, 2] })],
  R11: [
    trace('pr-early-diastolic-velocity', 0, { measure: [0] }),
    trace('pr-end-diastolic-velocity', 1, { measure: [1] }),
  ],
  R12: [trace('pulmonary-vascular-resistance', 0, { label: 'Doppler estimate of pulmonary vascular resistance' })],
  R13: [trace('rv-free-wall-strain', 0, { view: 0 }), trace('rv-global-longitudinal-strain', 1, { view: 1 })],
  R14: [
    image('aortic-arch-diameter', 0, { label: 'Aortic arch diameter' }),
    image('descending-aorta-diameter', 1, { label: 'Descending aortic diameter' }),
    image('abdominal-aorta-diameter', 2, { label: 'Upper abdominal aortic diameter' }),
  ],
  R15: [
    trace('tricuspid-e-over-e-prime', 0, { label: 'Tricuspid E/e′', measure: [0, 3], acquire: [0, 1] }),
    trace('hepatic-peak-index', 2, {
      view: 2,
      label: 'Hepatic vein peak velocity index',
      measure: [1, 3],
      acquire: [2],
    }),
    trace('hepatic-systolic-filling-fraction', 3, {
      view: 2,
      label: 'Hepatic vein systolic filling fraction',
      measure: [2, 3],
      acquire: [2],
    }),
  ],
  R16: [
    trace('rv-edv-3d', 0, { view: 0, measure: [0, 2] }),
    trace('rv-esv-3d', 0, { view: 1, measure: [0, 2] }),
    trace('rv-edv-index', 0, { view: 0, measure: [0, 2] }),
    trace('rv-esv-index', 0, { view: 1, measure: [0, 2] }),
    trace('rv-ejection-fraction'),
    trace('rv-3d-ef'),
  ],
  R17: [
    trace('ra-esv-index-3d', 0, { noAcquisition: true, measure: [1, 2], acquire: [1] }),
    trace('ra-edv-index-3d', 0, { noAcquisition: true, measure: [1, 2], acquire: [1] }),
    image('ra-volume-index-disks', 0, { measure: [0] }),
    image('ra-volume-index-area-length', 0, { measure: [0] }),
  ],
  R18: [image('aortic-plaque-thickness')],
  R19: [image('aortic-wall-thickness')],
  X01: [
    image('diastolic-wall-thickness', 0, { measure: [0] }),
    image('segmental-systolic-thickening', 0, { measure: [0] }),
    trace('peak-wmsi', 0, { measure: [1, 2] }),
    trace('wmsi-change-with-stress', 0, { measure: [1, 2] }),
    trace('segments-with-contractile-reserve', 0, { measure: [3] }),
  ],
  X02: [image('peak-rv-wmsi')],
  X04: [trace('lvef-change-with-stress', 0, { measure: [0] }), image('gls-change-with-exercise', 2, { measure: [1] })],
  X05: [
    trace('aortic-mean-gradient-increase', 0, { view: 0 }),
    trace('mitral-mean-gradient-increase', 2, { view: 1, acquire: [1, 0] }),
    trace('mitral-mean-gradient', 2, {
      view: 1,
      measure: [0],
      acquire: [1, 0],
      label: 'Exercise mean transmitral gradient',
    }),
  ],
  X06: [
    trace('dse-stroke-volume-increase', 0, { suppressFormula: true, measure: [0] }),
    trace('stroke-volume-increase-with-stress', 0, { suppressFormula: true, measure: [0] }),
    trace('aortic-valve-area', 1, { view: 2, label: 'Projected aortic valve area', measure: [1, 2] }),
  ],
  X07: [trace('e-over-e-prime-average'), trace('tr-velocity', 1, { view: 3, measure: [0, 1, 2] })],
  X08: [trace('coronary-flow-reserve', 0, { acquire: [1] })],
  X09: [trace('exercise-pulmonary-pressure', 0, { label: 'Exercise pulmonary pressure and flow' })],
  C01: [trace('paat-to-rvet-ratio'), trace('rvet-to-paat-ratio')],
  C02: [
    image('rv-fac-fraction', 0, { measure: [0] }),
    image('lv-systolic-eccentricity-index', 2, { measure: [1], acquire: [1] }),
    image('lv-fractional-shortening', 3, { measure: [2], acquire: [1] }),
  ],
  C03: [image('weight-indexed-output', 0, { label: 'Weight-indexed ventricular output' })],
  C04: [trace('la-to-aorta-ratio')],
  C05: [trace('branch-pa-diastolic-velocity', 1)],
  C06: [trace('branch-pa-peak-velocity', 1, { view: 2, acquire: [2, 1] })],
  C07: [trace('pda-right-to-left-flow', 0, { view: 2, label: 'PDA shunt direction', measure: [1], checks: [1, 0] })],
  C08: [trace('pulmonary-vein-velocity', 0, { acquire: [1], view: 1 })],
  C09: [
    trace('coarctation-peak', 0, { view: 1, label: 'Coarctation peak velocity' }),
    trace('coarctation-abdominal-flow', 1, { view: 2, label: 'Abdominal Doppler in coarctation' }),
  ],
  C10: [trace('asd-diameter', 0, { measure: [0, 1] }), trace('atrial-septal-rim', 0, { measure: [2], checks: [1] })],
  C11: [trace('pfo-contrast', 0, { view: 1, label: 'Agitated saline contrast for PFO' })],
  C12: [trace('interatrial-septum-excursion', 0, { label: 'Interatrial septal excursion' })],
  C13: [trace('qp-qs', 0, { label: 'Pulmonary to systemic flow ratio (Qp/Qs)' })],
  C14: [trace('vsd-peak-gradient', 0, { label: 'VSD peak interventricular gradient' })],
  C15: [trace('modified-av-valve-index', 0, { label: 'Modified AV valve index' })],
  C16: [trace('septal-leaflet-displacement', 0, { view: 1, label: 'Ebstein anomaly septal leaflet displacement' })],
  C17: [image('fontan-pathway', 0, { label: 'Fontan pathway flow' })],
  P01: [image('measurement-z-score')],
  P02: [
    trace('short-axis-lv-m-mode', 0, { label: 'Paediatric LV M-mode dimensions' }),
    trace('short-axis-wall-m-mode', 1, { label: 'Paediatric M-mode wall thickness' }),
  ],
  P03: [image('lv-wall-thickness-z-score')],
  P04: [
    image('mitral-annulus-transverse', 0, { label: 'Paediatric mitral annulus, transverse' }),
    image('mitral-annulus-ap-diameter', 1, { label: 'Paediatric mitral annulus, AP' }),
    image('tricuspid-annulus-diameter', 2, { label: 'Paediatric tricuspid annulus, transverse' }),
    image('tricuspid-annulus-ap-diameter', 3, { label: 'Paediatric tricuspid annulus, AP' }),
  ],
  P05: [
    image('aortic-annulus-diameter', 0, { label: 'Paediatric aortic annulus' }),
    image('pulmonary-annulus-diameter', 1, { label: 'Paediatric pulmonary annulus' }),
  ],
  P06: [
    image('aortic-root-diameter', 1, { label: 'Paediatric aortic root' }),
    image('sinotubular-junction-diameter', 2, { label: 'Paediatric sinotubular junction' }),
    image('ascending-aorta-diameter', 3, { label: 'Paediatric ascending aorta' }),
  ],
  P07: [
    image('proximal-arch', 0, { label: 'Paediatric proximal arch' }),
    image('distal-arch', 1, { label: 'Paediatric distal arch' }),
    image('isthmus', 2, { label: 'Paediatric aortic isthmus' }),
  ],
  P08: [
    image('pa-diameter', 0, { label: 'Paediatric main pulmonary artery diameter' }),
    image('rpa-diameter', 1, { label: 'Paediatric right pulmonary artery diameter' }),
    image('lpa-diameter', 2, { label: 'Paediatric left pulmonary artery diameter' }),
  ],
  P09: [
    image('lmca-diameter', 0, { label: 'Paediatric left main coronary artery diameter' }),
    image('lad-diameter', 1, { label: 'Paediatric LAD diameter' }),
    image('rca-diameter', 2, { label: 'Paediatric right coronary artery diameter' }),
  ],
  P10: [
    image('phn-lv-area', 0, { label: 'PHN LV endocardial area' }),
    image('phn-lv-length', 1, { label: 'PHN LV length' }),
    image('phn-lv-mass', 2, { label: 'PHN LV mass' }),
  ],
  P11: [
    image('paediatric-la-area', 0, { label: 'Paediatric LA area' }),
    image('ra-area', 1, { label: 'Paediatric RA area' }),
    image('paediatric-la-contours', 2, { label: 'Paediatric biplane LA contours' }),
  ],
  P15: [trace('tapse', 0, { label: 'Paediatric TAPSE' })],
  P16: [
    trace('rv-free-wall-strain', 0, { view: 0, label: 'Paediatric RV free-wall strain', acquire: [0, 2] }),
    trace('rv-global-longitudinal-strain', 1, { view: 1, label: 'Paediatric RV four-chamber strain', acquire: [0, 2] }),
    image('lv-gls', 2, { label: 'Paediatric LV longitudinal strain', acquire: [1, 2], measure: [0, 1], checks: [1] }),
  ],
};

let catalog: MethodTarget[] | undefined;
export function methodTargets(): MethodTarget[] {
  if (!approvedAtlas()) return [];
  if (catalog) return catalog;
  const { parameters } = getContent().bundle;
  catalog = atlasIndex().flatMap(({ code, title }) =>
    (selections[code] ?? []).map((spec) => ({
      ...spec,
      code,
      id: spec.id ?? code.toLowerCase() + '-' + spec.parameter,
      label: spec.label ?? parameters.get(spec.parameter)?.name ?? title,
    })),
  );
  return catalog;
}

/** An unrecognised or ambiguous combination has no safe default. */
export function targetFor(code: string, parameter: string, topic?: string): MethodTarget | undefined {
  return methodTargets().find((t) => t.code === code && t.parameter === parameter && (!t.topic || t.topic === topic));
}
