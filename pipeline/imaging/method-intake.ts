import { privateInput, privateOutput } from '../paths/private-stage';
/** Build a private method authoring queue from the exact handoff, legacy records and reference inventory. */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import type { ImagingMethodV2, Hold, Fact } from '../../schema/generated/imaging-method-v2';
import { getContent } from '../../site/lib/content';
import { measurementLinks } from '../../site/lib/measurement-links';
import { buildCoverageInventory } from '../../core/imaging/coverage';
import type { ImagingManifest } from '../../core/imaging/views';
import { indexDraftMethods, parseMethodDraft } from '../../core/imaging/method-authoring';
import { legacyViewBindings } from '../../core/imaging/legacy-bindings';
import { validateAcquisitionNotes, type AcquisitionNote } from '../../core/imaging/acquisition';
const expected = '84d50e659c53679206927a8a83c7c109d06834d1e88c000852e999ce0d041865';
const hold = (field: string, reason: string, owner: Hold['owner'] = 'echo-sme'): Hold => ({
  field,
  reason,
  owner,
  nextAction: 'Supply and independently review exact evidence or placement before enabling this field.',
});
function createDraft(
  id: string,
  title: string,
  parameterIds: string[],
  technique: ImagingMethodV2['technique'],
  candidateViews: string[],
  analysisRequired: boolean,
  unmappedVariables: string[] = [],
): ImagingMethodV2 {
  return {
    schemaVersion: 2,
    id,
    title,
    parameterIds,
    unmappedVariables,
    population: 'adult',
    exclusions: ['No automatic transfer to paediatric, neonatal, preterm or other examination populations.'],
    modality: 'Echo',
    route: 'TTE',
    technique,
    requiredFrames: [],
    candidateViews,
    analysisRequired,
    facts: [],
    candidates: [],
    holds: [
      hold(
        'source',
        'The handoff specifies a method family, not independently verified acquisition facts.',
        'source-reviewer',
      ),
      hold('geometry', 'Anatomy approval is not approval of the measurement overlay.'),
      hold('reference-edge', 'Exact occurrence, evidence edition and technique require review.'),
    ],
    lifecycle: 'held',
    origin: 'handoff',
  };
}
export function methodIntake(
  briefPath: string,
  manifest: ImagingManifest,
  checkedFields?: {
    fields: Record<string, Fact[]>;
    acquisitions?: AcquisitionNote[];
  },
) {
  const brief = readFileSync(privateInput(briefPath));
  if (createHash('sha256').update(brief).digest('hex') !== expected) throw new Error('Unexpected handoff revision');
  const { bundle } = getContent();
  const join = measurementLinks();
  const editions = new Map([...bundle.sources].map(([id, source]) => [id, String(source.year)]));
  const inventory = buildCoverageInventory(bundle, join);
  const methods: ImagingMethodV2[] = [
    createDraft('lvedd-2d-plax-adult', 'LVEDD', ['lvedd'], '2D', ['01'], false),
    createDraft(
      'aortic-dimensions-adult',
      'Aortic root and ascending aorta dimensions',
      ['aortic-root-diameter', 'ascending-aorta-diameter'],
      '2D',
      ['01', '23'],
      false,
      ['Separate site-specific methods and edge conventions'],
    ),
    createDraft('lavi-biplane-adult', 'LAVI biplane', ['la-volume-index'], '2D', ['15', '16'], false),
    createDraft('rv-fac-adult', 'RV FAC', ['rv-fac-fraction'], '2D', ['13'], false),
    createDraft('tapse-mmode-adult', 'TAPSE', ['tapse'], 'M-mode', ['13'], true),
    createDraft(
      'mitral-e-a-adult',
      'Mitral inflow E/A',
      ['mitral-e-velocity', 'mitral-a-velocity', 'mitral-e-a-ratio'],
      'PW',
      ['09'],
      true,
    ),
    createDraft(
      'mitral-annular-e-prime-adult',
      'Mitral annular e′',
      ['e-prime-septal', 'e-prime-lateral', 'e-prime-average', 'mitral-annular-e-prime'],
      'TDI',
      ['09'],
      true,
    ),
    createDraft('pulmonary-venous-flow-adult', 'Pulmonary venous flow', [], 'PW', ['29'], true, [
      'S, D, S/D, Ar velocity, isolated Ar duration; Ar−A is a distinct derived parameter and not a substitute.',
    ]),
    createDraft('lvot-vti-adult', 'LVOT VTI', ['lvot-vti'], 'PW', ['10', '12'], true),
    createDraft(
      'av-vmax-adult',
      'Native aortic CW velocity and gradients',
      ['av-peak-velocity', 'aortic-peak-gradient', 'aortic-mean-gradient'],
      'CW',
      ['10', '12', '24'],
      true,
      ['Aortic jet VTI is an acquisition component, not a separately registered parameter.'],
    ),
    createDraft('tr-vmax-adult', 'TR Vmax', ['tr-velocity'], 'CW', ['02', '09', '13'], true),
    createDraft('pisa-radius-adult', 'PISA radius', ['pisa-radius'], 'colour', [], true, [
      'Lesion-specific colour figure and method; no anatomical substitute',
    ]),
  ];
  // Explicit source-specific method families, not associations inferred from parameter names or units.
  const additional = [
    createDraft(
      'athlete-compacted-myocardium-adult',
      'Young adult athlete · compacted myocardial layer',
      ['compacted-layer-thickness'],
      '2D',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'atrial-smr-mitral-annulus-ap-adult',
      'Atrial secondary MR · annular AP dimension',
      ['mitral-annulus-ap-diameter'],
      '2D',
      ['01', '12'],
      false,
    ),
    createDraft(
      'primary-mr-mitral-lvot-vti-adult',
      'Isolated organic MR · mitral to LVOT PW VTI ratio',
      ['mitral-lvot-vti-ratio'],
      'derived',
      ['09', '10', '12'],
      false,
    ),
    createDraft(
      'rheumatic-mr-jet-length-adult',
      'Rheumatic MR · colour jet length',
      ['mr-jet-length'],
      'colour',
      ['01', '09', '11', '12'],
      true,
    ),
    createDraft(
      'lv-border-visibility-rest-adult',
      'Resting LV endocardial visibility · enhancement assessment',
      ['nonvisualised-lv-segments'],
      'qualitative',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'lv-border-visibility-stress-adult',
      'Stress LV endocardial visibility · enhancement assessment',
      ['nonvisualised-lv-segments'],
      'qualitative',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'aortic-prosthetic-pvl-extent-adult',
      'Aortic prosthesis · PVL circumferential extent',
      ['pvl-circumferential-extent'],
      'colour',
      [],
      true,
    ),
    createDraft(
      'native-as-vmax-progression-adult',
      'Native AS · serial peak velocity progression',
      ['av-peak-velocity-progression'],
      'derived',
      ['10', '12', '24'],
      false,
    ),
    createDraft(
      'ctrcd-gls-relative-decline-adult',
      'Cancer therapy surveillance · relative GLS decline',
      ['gls-relative-decline'],
      'derived',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'ctrcd-lvef-change-adult',
      'Cancer therapy surveillance · absolute LVEF decrease',
      ['lvef-decrease-from-baseline'],
      'derived',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'hcm-max-wall-thickness-adult',
      'HCM · maximum LV myocardial wall thickness',
      ['max-lv-wall-thickness'],
      '2D',
      ['01', '06', '07', '08', '09', '11', '12'],
      false,
    ),
    createDraft(
      'hcm-lvot-gradient-adult',
      'HCM · dynamic LV outflow obstruction peak CW gradient',
      ['lvot-peak-gradient'],
      'CW',
      ['01', '10', '12'],
      true,
    ),
    createDraft(
      'hcm-midventricular-gradient-adult',
      'HCM · midventricular obstruction CW gradient',
      ['midventricular-gradient'],
      'CW',
      ['09', '11', '12'],
      true,
    ),
    createDraft(
      'mitral-inflow-respiratory-adult',
      'Mitral E respiratory variation · spontaneous breathing',
      ['mitral-e-respiratory-variation'],
      'PW',
      ['09'],
      true,
    ),
    createDraft(
      'tricuspid-inflow-respiratory-adult',
      'Tricuspid E respiratory variation · spontaneous breathing',
      ['tricuspid-e-respiratory-variation'],
      'PW',
      ['02', '09', '13'],
      true,
    ),
    createDraft(
      'native-ts-continuity-adult',
      'Native tricuspid stenosis · continuity valve area',
      ['tricuspid-valve-area'],
      'derived',
      ['02', '09', '13', '05', '10', '12'],
      false,
    ),
    createDraft(
      'lv-regional-apical-sparing-adult',
      'LV regional longitudinal strain · relative apical sparing',
      ['apical-sparing-ratio'],
      'strain',
      ['09', '11', '12'],
      true,
    ),
    createDraft(
      'mitral-e-acceleration-af-adult',
      'Mitral E peak acceleration rate · atrial fibrillation',
      ['mitral-e-acceleration-rate'],
      'PW',
      ['09'],
      true,
    ),
    createDraft(
      'lv-e-srivr-adult',
      'Mitral E / LV isovolumic-relaxation strain rate · transplant',
      ['e-srivr-ratio'],
      'derived',
      ['09', '11', '12'],
      false,
    ),
    createDraft(
      'la-ap-diameter-2d-adult',
      'LA anteroposterior diameter · 2D PLAX',
      ['la-diameter'],
      '2D',
      ['01'],
      false,
    ),
    createDraft(
      'tricuspid-annulus-2d-adult',
      'Native tricuspid annular diameter and BSA index',
      ['tricuspid-annulus-diameter', 'tricuspid-annulus-index'],
      '2D',
      ['09'],
      false,
    ),
    createDraft(
      'rv-lv-basal-diameter-adult',
      'RV/LV basal linear diameter ratio · apical four-chamber',
      ['rv-lv-ratio', 'rv-lv-basal-ratio'],
      '2D',
      ['09'],
      false,
    ),
    createDraft(
      'lv-fractional-shortening-linear-adult',
      'LV fractional shortening · linear 2D dimensions',
      ['lv-fractional-shortening'],
      'derived',
      ['01'],
      false,
    ),
    createDraft(
      'lvedd-index-adult',
      'LV internal end-diastolic diameter indexed to BSA',
      ['lvedd-index'],
      'derived',
      ['01'],
      false,
    ),
    createDraft(
      'lv-mass-height-index-adult',
      'LV mass indexed to height raised to 2.7',
      ['lv-mass-height-index'],
      'derived',
      ['01'],
      false,
    ),
    createDraft(
      'lv-mass-3d-adult',
      'LV 3D myocardial mass indexed to BSA',
      ['lv-mass-index-3d'],
      '3D',
      ['09', '11', '12'],
      true,
    ),
    createDraft(
      'ra-volumes-3d-adult',
      'RA 3D end-diastolic and end-systolic volume indices',
      ['ra-edv-index-3d', 'ra-esv-index-3d'],
      '3D',
      ['14'],
      true,
    ),
    createDraft(
      'rv-pa-coupling-adult',
      'TAPSE / estimated pulmonary artery systolic pressure',
      ['tapse-pasp-ratio'],
      'derived',
      ['13', '02', '09', '18'],
      false,
    ),
    createDraft(
      'descending-thoracic-aorta-tte-adult',
      'Descending thoracic aorta · TTE structural diameter',
      ['descending-aorta-diameter'],
      '2D',
      ['01', '21'],
      false,
    ),
    createDraft(
      'upper-abdominal-aorta-tte-adult',
      'Upper abdominal aorta · TTE localisation and diameter',
      ['abdominal-aorta-diameter'],
      '2D',
      ['34'],
      false,
    ),
    createDraft(
      'pericardial-effusion-size-2d-adult',
      'Pericardial effusion · echo-free separation at end-diastole',
      ['pericardial-effusion-size'],
      '2D',
      ['01', '07', '09', '17'],
      false,
    ),
    createDraft(
      'native-tr-cw-quant-adult',
      'Native tricuspid regurgitation · CW integral for quantitation',
      [],
      'CW',
      ['02', '09', '13'],
      true,
      ['TR VTI is not a pressure estimate or severity classification.'],
    ),
    createDraft(
      'native-mr-vc-width-adult',
      'Native mitral regurgitation \u00b7 2D colour vena contracta width',
      ['vena-contracta-width'],
      'colour',
      ['01', '09', '11'],
      false,
    ),
    createDraft(
      'native-mr-vc-area-adult',
      'Native mitral regurgitation \u00b7 3D colour vena contracta area',
      ['vena-contracta-area'],
      '3D',
      ['01', '09', '11'],
      true,
    ),
    createDraft(
      'native-ar-vc-width-adult',
      'Native aortic regurgitation \u00b7 2D colour vena contracta width',
      ['vena-contracta-width'],
      'colour',
      ['01', '23'],
      false,
    ),
    createDraft(
      'native-tr-vc-width-adult',
      'Native tricuspid regurgitation \u00b7 2D colour vena contracta width',
      ['vena-contracta-width'],
      'colour',
      ['02', '09', '13'],
      false,
    ),
    createDraft(
      'native-tr-vc-area-adult',
      'Native tricuspid regurgitation \u00b7 3D colour vena contracta area',
      ['vena-contracta-area'],
      '3D',
      ['02', '09', '13'],
      true,
    ),
    createDraft(
      'native-ar-jet-ratios-adult',
      'Native central aortic regurgitation \u00b7 jet/LVOT width and area',
      ['ar-jet-width-to-lvot-width', 'ar-jet-area-to-lvot-area'],
      'colour',
      ['01', '04', '23'],
      false,
    ),
    createDraft(
      'native-pr-jet-width-adult',
      'Native pulmonary regurgitation \u00b7 proximal jet width relative to annulus',
      ['pr-jet-width-to-annulus', 'pr-jet-width-percent-annulus'],
      'colour',
      ['05', '26'],
      false,
    ),
    createDraft(
      'native-tr-jet-area-adult',
      'Native tricuspid regurgitation \u00b7 distal colour jet area',
      ['colour-jet-area'],
      'colour',
      ['02', '09', '13'],
      false,
    ),
    createDraft(
      'native-mr-pisa-quant-adult',
      'Native mitral regurgitation \u00b7 PISA-derived EROA and regurgitant volume',
      ['eroa', 'regurgitant-volume'],
      'derived',
      ['01', '09', '11', '12'],
      false,
    ),
    createDraft(
      'native-ar-pisa-radius-adult',
      'Native aortic regurgitation \u00b7 early diastolic PISA radius',
      ['pisa-radius'],
      'colour',
      ['01', '10', '12'],
      true,
    ),
    createDraft(
      'native-ar-pisa-quant-adult',
      'Native aortic regurgitation \u00b7 PISA-derived EROA and regurgitant volume',
      ['eroa', 'regurgitant-volume'],
      'derived',
      ['01', '10', '12'],
      false,
    ),
    createDraft(
      'native-tr-pisa-radius-adult',
      'Native tricuspid regurgitation \u00b7 PISA radius',
      ['pisa-radius'],
      'colour',
      ['02', '09', '13'],
      true,
    ),
    createDraft(
      'native-tr-pisa-quant-adult',
      'Native tricuspid regurgitation \u00b7 PISA-derived EROA and regurgitant volume',
      ['eroa', 'regurgitant-volume'],
      'derived',
      ['02', '09', '13'],
      false,
    ),
    createDraft(
      'native-mr-volumetric-adult',
      'Isolated native mitral regurgitation \u00b7 Doppler/volumetric volume, fraction and EROA',
      ['eroa', 'regurgitant-volume', 'regurgitant-fraction'],
      'derived',
      ['01', '09', '10', '11', '12'],
      false,
    ),
    createDraft(
      'native-ar-volumetric-adult',
      'Isolated native aortic regurgitation \u00b7 Doppler/volumetric volume, fraction and EROA',
      ['eroa', 'regurgitant-volume', 'regurgitant-fraction'],
      'derived',
      ['01', '09', '10', '11', '12'],
      false,
    ),
    createDraft(
      'native-pr-volumetric-adult',
      'Native pulmonary regurgitation \u00b7 Doppler volume and fraction',
      ['regurgitant-volume', 'regurgitant-fraction'],
      'derived',
      ['05', '26'],
      false,
    ),
    createDraft(
      'native-ar-descending-pw-adult',
      'Native aortic regurgitation \u00b7 descending thoracic aorta PW reversal',
      ['descending-aorta-end-diastolic-reversal-velocity'],
      'PW',
      ['21'],
      true,
    ),
    createDraft(
      'mitral-e-e-prime-adult',
      'Mitral E/e′ · site-specific and average',
      ['e-over-e-prime-septal', 'e-over-e-prime-lateral', 'e-over-e-prime-average'],
      'derived',
      ['09'],
      false,
    ),
    createDraft(
      'lv-ivrt-cw-adult',
      'LV isovolumic relaxation time · simultaneous CW',
      ['ivrt'],
      'CW',
      ['10', '12'],
      true,
    ),
    createDraft(
      'lv-ivrt-te-adult',
      'IVRT to E/e′ onset delay · matched beats',
      ['ivrt-te-e-prime-ratio'],
      'derived',
      ['09', '10', '12'],
      false,
      ['T(E−e′) is a distinct interval, not E/e′ velocity ratio.'],
    ),
    createDraft(
      'pv-ar-a-adult',
      'Pulmonary venous Ar minus mitral A duration',
      ['ar-a-duration'],
      'derived',
      ['09', '29'],
      false,
    ),
    createDraft(
      'pv-forward-sff-adult',
      'Pulmonary venous systolic filling fraction',
      ['pulmonary-vein-systolic-filling-fraction'],
      'PW',
      ['29'],
      true,
    ),
    createDraft(
      'pv-d-deceleration-adult',
      'Pulmonary venous D-wave deceleration time',
      ['pulmonary-vein-d-deceleration-time'],
      'PW',
      ['29'],
      true,
    ),
    createDraft(
      'rv-mpi-pw-adult',
      'RV myocardial performance index · PW approach',
      ['rv-mpi-pulsed-doppler', 'rv-mpi'],
      'derived',
      ['13', '26'],
      false,
    ),
    createDraft(
      'rv-mpi-tdi-adult',
      'RV myocardial performance index · single-beat TDI',
      ['rv-mpi-tissue-doppler', 'rv-mpi'],
      'TDI',
      ['13'],
      true,
    ),
    createDraft(
      'tricuspid-inflow-pw-adult',
      'Native tricuspid inflow · PW E and A',
      ['tricuspid-e-velocity'],
      'PW',
      ['13'],
      true,
    ),
    createDraft(
      'rvot-plax-2d-adult',
      'Proximal RVOT · PLAX end-diastolic diameter',
      ['rvot-plax-diameter'],
      '2D',
      ['01'],
      false,
    ),
    createDraft(
      'rvot-psax-proximal-2d-adult',
      'Proximal RVOT · PSAX end-diastolic diameter',
      ['rvot-proximal-diameter'],
      '2D',
      ['04', '05'],
      false,
    ),
    createDraft(
      'rvot-psax-distal-2d-adult',
      'Distal RVOT · PSAX end-diastolic diameter',
      ['rvot-distal-diameter'],
      '2D',
      ['26'],
      false,
    ),
    createDraft('mpa-2d-adult', 'Main pulmonary artery · end-diastolic diameter', ['pa-diameter'], '2D', ['26'], false),
    createDraft(
      'rv-wall-subcostal-2d-adult',
      'RV free-wall thickness · subcostal end-diastole',
      ['rv-wall-thickness'],
      '2D',
      ['17', '01'],
      false,
    ),
    createDraft(
      'lv-flow-propagation-adult',
      'LV inflow propagation velocity · colour M-mode',
      ['flow-propagation-velocity'],
      'colour',
      ['09'],
      true,
    ),
    createDraft(
      'lv-e-vp-adult',
      'Mitral E to colour M-mode propagation velocity ratio',
      ['e-vp-ratio'],
      'derived',
      ['09'],
      false,
    ),
    createDraft(
      'rv-s-prime-tdi-adult',
      'Lateral tricuspid annular systolic tissue velocity',
      ['tricuspid-annular-s-prime'],
      'TDI',
      ['13'],
      true,
    ),
    createDraft(
      'rvot-pw-adult',
      'RV outflow PW acceleration time and velocity integral',
      ['rvot-acceleration-time'],
      'PW',
      ['05', '26'],
      true,
      ['RVOT VTI is an acquisition component, not a separately registered parameter.'],
    ),
    createDraft(
      'lv-gls-ste-adult',
      'LV global longitudinal strain · 2D speckle tracking',
      ['lv-gls'],
      'strain',
      ['09', '11', '12'],
      true,
    ),
    createDraft(
      'rv-free-wall-ste-adult',
      'RV free-wall longitudinal strain · three segments',
      ['rv-free-wall-strain'],
      'strain',
      ['13'],
      true,
    ),
    createDraft(
      'rv-four-chamber-ste-adult',
      'RV four-chamber longitudinal strain · six segments',
      ['rv-global-longitudinal-strain'],
      'strain',
      ['13'],
      true,
    ),
    createDraft(
      'la-strain-rr-adult',
      'LA reservoir strain · QRS reference',
      ['la-reservoir-strain'],
      'strain',
      ['15', '16'],
      true,
      ['Conduit and contractile phases are separate from reservoir strain.'],
    ),
    createDraft('la-strain-pp-adult', 'LA strain · P-wave reference', [], 'strain', ['15', '16'], true, [
      'P-wave referenced strain is a separate convention; no automatic equivalence to QRS referenced rows.',
    ]),
    createDraft(
      'rv-volumes-3d-adult',
      'RV full-volume 3D volumes and ejection fraction',
      ['rv-edv-3d', 'rv-esv-3d', 'rv-edv-index', 'rv-esv-index', 'rv-3d-ef'],
      '3D',
      ['13'],
      true,
    ),
    createDraft(
      'rheumatic-ms-cw-adult',
      'Rheumatic native mitral stenosis · CW gradient and pressure half-time',
      ['mitral-mean-gradient', 'mitral-peak-gradient', 'pressure-half-time', 'mitral-valve-area'],
      'CW',
      ['09'],
      true,
      ['Transmitral CW VTI is a distinct acquisition component.'],
    ),
    createDraft(
      'rheumatic-ms-planimetry-adult',
      'Rheumatic native mitral stenosis · 2D planimetry',
      ['mitral-valve-area'],
      '2D',
      ['06'],
      false,
    ),
    createDraft(
      'native-ts-cw-adult',
      'Native tricuspid stenosis · CW inflow',
      ['tricuspid-mean-gradient', 'tricuspid-inflow-vti', 'pressure-half-time'],
      'CW',
      ['02', '09'],
      true,
    ),
    createDraft(
      'native-ps-cw-adult',
      'Native pulmonary valvar stenosis · CW gradient',
      ['pulmonary-peak-velocity', 'pulmonary-peak-gradient'],
      'CW',
      ['03', '05'],
      true,
    ),
    createDraft(
      'prosthetic-av-cw-adult',
      'Prosthetic aortic valve · CW gradients and timing',
      [
        'av-peak-velocity',
        'aortic-mean-gradient',
        'aortic-peak-gradient',
        'prosthetic-acceleration-time',
        'at-et-ratio',
      ],
      'CW',
      ['10', '12', '24'],
      true,
      ['Ejection time and acceleration/ejection time ratio are separate components.'],
    ),
    createDraft(
      'prosthetic-mv-cw-adult',
      'Prosthetic mitral valve · CW inflow',
      ['mitral-peak-velocity', 'mitral-mean-gradient', 'mitral-peak-gradient', 'pressure-half-time'],
      'CW',
      ['09'],
      true,
      ['Prosthetic MV VTI is distinct from native mitral PW.'],
    ),
    createDraft(
      'prosthetic-tv-cw-adult',
      'Prosthetic tricuspid valve · CW inflow',
      ['tricuspid-mean-gradient', 'prosthetic-tricuspid-vti', 'pressure-half-time'],
      'CW',
      ['02', '09', '13'],
      true,
    ),
    createDraft(
      'prosthetic-pv-cw-adult',
      'Prosthetic pulmonary valve · CW velocity and gradient',
      ['pulmonary-peak-velocity', 'pulmonary-mean-gradient', 'pulmonary-peak-gradient'],
      'CW',
      ['03', '05'],
      true,
    ),
    createDraft(
      'prosthetic-av-savr-continuity-adult',
      'Surgical aortic replacement · matched LVOT and continuous-wave continuity',
      ['prosthetic-eoa', 'av-velocity-ratio', 'eoa-index'],
      'derived',
      ['01', '10', '12', '24'],
      false,
      ['SAVR-specific diameter and PW VTI are separate inputs. No patient calculator.'],
    ),
    createDraft(
      'prosthetic-av-tavi-continuity-adult',
      'Transcatheter aortic replacement · matched stent and PW site continuity',
      ['prosthetic-eoa', 'av-velocity-ratio', 'eoa-index'],
      'derived',
      ['01', '10', '12', '24'],
      false,
      [
        'TAVI-specific matched diameter and PW site; never mix external and internal approaches. No patient calculator.',
      ],
    ),
    createDraft(
      'prosthetic-mv-ratio-adult',
      'Prosthetic mitral valve · inflow-to-LVOT ratio and EOA',
      ['prosthetic-mitral-vti-ratio', 'prosthetic-eoa', 'eoa-index'],
      'derived',
      ['01', '09', '10', '12'],
      false,
      ['Prosthetic MV CW VTI, LVOT forward stroke volume and PW VTI are separate inputs.'],
    ),
    createDraft(
      'prosthetic-tv-ratio-adult',
      'Prosthetic tricuspid valve · inflow-to-LVOT ratio and EOA',
      ['prosthetic-tricuspid-vti-ratio', 'prosthetic-eoa'],
      'derived',
      ['01', '02', '09', '10', '12'],
      false,
      ['Prosthetic TV CW VTI, valid forward stroke volume and LVOT PW VTI are separate inputs.'],
    ),
    createDraft(
      'native-mr-cw-adult',
      'Native mitral regurgitation · CW spectrum',
      ['mr-peak-velocity'],
      'CW',
      ['09', '11', '12'],
      true,
      ['MR VTI is an acquisition component; not a severity grade.'],
    ),
    createDraft(
      'native-ar-cw-adult',
      'Native aortic regurgitation · CW spectrum',
      ['ar-peak-velocity', 'pressure-half-time'],
      'CW',
      ['01', '10', '12'],
      true,
      ['AR pressure half-time is distinct from mitral stenosis or PR pressure half-time.'],
    ),
    createDraft(
      'native-pr-cw-adult',
      'Native pulmonary regurgitation · CW spectrum',
      ['pr-early-diastolic-velocity', 'pr-end-diastolic-velocity', 'pr-deceleration-time', 'pr-index'],
      'CW',
      ['05'],
      true,
      ['Early and end-diastolic PR velocity are different time points.'],
    ),
    createDraft(
      'right-heart-pressure-adult',
      'RV systolic and estimated pulmonary systolic pressure',
      ['rvsp', 'spap'],
      'derived',
      ['02', '09', '13', '18'],
      false,
      ['TR peak velocity and estimated RAP are separate inputs; no patient calculator.'],
    ),
    createDraft(
      'native-as-continuity-adult',
      'Native aortic stenosis · continuity equation and Doppler ratios',
      ['aortic-valve-area', 'aortic-valve-area-index', 'av-velocity-ratio', 'stroke-volume-index'],
      'derived',
      ['01', '10', '12', '24'],
      false,
      ['LVOT diameter, BSA, LVOT and AV peak velocities and VTIs are distinct inputs. No patient calculator.'],
    ),
    createDraft(
      'lvesd-2d-plax-adult',
      'LV end-systolic internal diameter',
      ['lvesd', 'lvesd-index'],
      '2D',
      ['01'],
      false,
    ),
    createDraft(
      'lv-wall-thickness-2d-plax-adult',
      'LV septal and posterior wall thickness',
      ['septal-wall-thickness', 'posterior-wall-thickness', 'relative-wall-thickness', 'lv-mass', 'lv-mass-index'],
      '2D',
      ['01'],
      false,
    ),
    createDraft(
      'lv-volumes-biplane-adult',
      'Biplane LV volumes and ejection fraction',
      ['lv-edv', 'lv-edv-index', 'lv-esv', 'lv-esv-index', 'lvef'],
      '2D',
      ['09', '11'],
      false,
    ),
    createDraft(
      'rv-linear-dimensions-adult',
      'RV basal, mid-cavity and longitudinal dimensions',
      [
        'rv-basal-diameter',
        'rv-basal-diameter-index',
        'rv-mid-diameter',
        'rv-mid-diameter-index',
        'rv-longitudinal-diameter',
      ],
      '2D',
      ['13'],
      false,
    ),
    createDraft(
      'ra-size-2d-adult',
      'Right atrial dimensions, area and 2D volume',
      ['ra-area', 'ra-major-dimension', 'ra-minor-dimension', 'ra-volume-index-disks', 'ra-volume-index-area-length'],
      '2D',
      ['14'],
      false,
    ),
    createDraft(
      'ivc-respiratory-dimensions-adult',
      'IVC diameter and respiratory change',
      ['ivc-diameter', 'ivc-collapse', 'rap'],
      '2D',
      ['18'],
      false,
    ),
    createDraft(
      'lv-eccentricity-2d-adult',
      'LV eccentricity at end-diastole and end-systole',
      ['lv-eccentricity-index', 'lv-systolic-eccentricity-index'],
      '2D',
      ['07'],
      false,
    ),
    createDraft(
      'lv-linear-2d-psax-paediatric',
      'Paediatric LV internal dimensions in short axis · 2D',
      ['lvedd', 'lvesd', 'septal-wall-thickness', 'posterior-wall-thickness'],
      '2D',
      ['46'],
      false,
    ),
  ];
  const groups: Record<string, ImagingMethodV2['requiredFrames']> = {
    'la-ap-diameter-2d-adult': [{ role: 'end-systole', alternatives: ['01E'] }],
    'tricuspid-annulus-2d-adult': [{ role: 'end-diastole', alternatives: ['09A'] }],
    'rv-lv-basal-diameter-adult': [{ role: 'end-diastole', alternatives: ['09A'] }],
    'rvot-plax-2d-adult': [{ role: 'end-diastole', alternatives: ['01A'] }],
    'rvot-pw-adult': [{ role: 'local-candidate-bifurcation', alternatives: ['26A'] }],
    'rv-s-prime-tdi-adult': [{ role: 'lateral-annulus-localisation', alternatives: ['13A'] }],
    'lvesd-2d-plax-adult': [{ role: 'end-systole', alternatives: ['01E'] }],
    'lv-wall-thickness-2d-plax-adult': [{ role: 'end-diastole', alternatives: ['01A'] }],
    'lv-volumes-biplane-adult': [
      { role: 'a4c-end-diastole', alternatives: ['09A'] },
      { role: 'a4c-end-systole', alternatives: ['09C'] },
      { role: 'a2c-end-diastole', alternatives: ['11A'] },
      { role: 'a2c-end-systole', alternatives: ['11C'] },
    ],
    'rv-linear-dimensions-adult': [{ role: 'end-diastole', alternatives: ['13A'] }],
    'ra-size-2d-adult': [{ role: 'end-systole', alternatives: ['14B'] }],
    'ivc-respiratory-dimensions-adult': [
      { role: 'expiration', alternatives: ['18A'] },
      { role: 'inspiration', alternatives: ['18B'] },
    ],
    'lv-eccentricity-2d-adult': [
      { role: 'end-diastole', alternatives: ['07A'] },
      { role: 'end-systole', alternatives: ['07B'] },
    ],
    'lv-linear-2d-psax-paediatric': [
      { role: 'end-diastole', alternatives: ['46A'] },
      { role: 'end-systole', alternatives: ['46B'] },
    ],
  };
  const regurgitationScopes: Record<string, string> = {
    'native-tr-cw-quant-adult': 'Native TR only, for source-specific quantitative acquisition.',
    'native-mr-vc-width-adult': 'Native MR only.',
    'native-mr-vc-area-adult': 'Native MR colour-volume analysis only.',
    'native-ar-vc-width-adult': 'Native AR only.',
    'native-tr-vc-width-adult': 'Native TR only.',
    'native-tr-vc-area-adult': 'Native TR colour-volume analysis only.',
    'native-ar-jet-ratios-adult': 'Central single native AR jet only.',
    'native-pr-jet-width-adult': 'Native PR only.',
    'native-tr-jet-area-adult': 'Native TR only.',
    'native-mr-pisa-quant-adult': 'Native MR; valid hemispheric approximation only.',
    'native-ar-pisa-radius-adult': 'Native AR only.',
    'native-ar-pisa-quant-adult': 'Native AR; valid hemispheric approximation only.',
    'native-tr-pisa-radius-adult': 'Native TR only.',
    'native-tr-pisa-quant-adult': 'Native TR; valid hemispheric approximation only.',
    'native-mr-volumetric-adult': 'Isolated native MR; no shunt or interfering regurgitant lesion in the chosen flows.',
    'native-ar-volumetric-adult': 'Isolated native AR; no shunt or interfering regurgitant lesion in chosen flows.',
    'native-pr-volumetric-adult': 'Native PR only; limited validation.',
    'native-ar-descending-pw-adult': 'Native AR, descending thoracic aorta only.',
  };
  const regurgitationHolds: Record<string, string> = {
    'native-tr-cw-quant-adult':
      'No actual TR colour-guided alignment or spectral recording provided; illustrative envelope only.',
    'native-mr-vc-width-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-mr-vc-area-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-vc-width-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-tr-vc-width-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-tr-vc-area-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-jet-ratios-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-pr-jet-width-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-tr-jet-area-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-mr-pisa-quant-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-pisa-radius-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-pisa-quant-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-tr-pisa-radius-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-tr-pisa-quant-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-mr-volumetric-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-volumetric-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-pr-volumetric-adult':
      'Actual lesion-specific acquisition, colour/volume dataset and phase are not supplied; no mark on normal anatomy.',
    'native-ar-descending-pw-adult':
      'No reviewed exact sampling plane, spectral recording or measured ECG timing; diagram only illustrates the distinction between forward systolic flow and late persistent reversal.',
  };
  const structuralScopes: Record<string, string> = {
    'la-ap-diameter-2d-adult': 'Adult 2D PLAX only; M-mode is a separate acquisition.',
    'tricuspid-annulus-2d-adult': 'Adult native TV 2D TTE only, not a prosthetic or 3D annular area.',
    'rv-lv-basal-diameter-adult': 'Adult TTE linear ratio only; not an area ratio or CT ratio.',
    'lv-fractional-shortening-linear-adult':
      'Adult 2D PLAX linear fractional shortening; no M-mode or paediatric reference transfer.',
    'lvedd-index-adult': 'Adult 2D PLAX source-specific internal diameter index; paediatric Z scores separate.',
    'lv-mass-height-index-adult': 'Adult method-specific LV mass and height index; not a BSA index.',
    'lv-mass-3d-adult': 'Adult full-volume LV 3DE myocardial mass only.',
    'ra-volumes-3d-adult': 'Adult dedicated RA-focused 3D full-volume TTE only.',
    'rv-pa-coupling-adult': 'Adult RV-PA coupling index; adequate valid TAPSE and PASP only.',
    'descending-thoracic-aorta-tte-adult':
      'Adult TTE visible thoracic segment only; CT/CMR normal limits remain other modality.',
    'upper-abdominal-aorta-tte-adult':
      'Adult subcostal upper abdominal TTE only; not a complete vascular duplex or CT/CMR reference.',
    'pericardial-effusion-size-2d-adult':
      'Adult TTE assessment of fluid separation; no pericardial thickness inference.',
  };
  const structuralHolds: Record<string, string> = {
    'la-ap-diameter-2d-adult':
      'Candidate placement on centred end-systolic 01E requires independent landmark and timing review.',
    'tricuspid-annulus-2d-adult':
      'Candidate four-chamber hinge placement on 09A requires independent clinical confirmation of plane and leaflet attachments.',
    'rv-lv-basal-diameter-adult':
      'Both candidate marks use the same end-diastolic four-chamber artwork. Actual matched clinical plane and maximal basal inner dimensions require independent review.',
    'lv-fractional-shortening-linear-adult':
      'Paired LV end-diastolic and end-systolic dimensions require the same anatomical level and matched cycle; clinical measurement not inferred from artwork.',
    'lvedd-index-adult':
      'BSA is an independent input and no body-size or numerical inference is available from the artwork.',
    'lv-mass-height-index-adult':
      'Actual valid LV mass estimate and height in metres required; no clinical calculation from schematic or application of hypertension thresholds.',
    'lv-mass-3d-adult':
      'Full-volume datasets, endocardial/epicardial borders and software conventions absent; no invented mesh or volume from a still.',
    'ra-volumes-3d-adult':
      'The two still frames show RA anatomy, not full-volume 3DE or exact RA minimum and maximum. No volumetric contour or result claimed.',
    'rv-pa-coupling-adult':
      'No clinical estimate when TR envelope, RAP or absence of relevant RV outflow obstruction is not established; no calculated schematic ratio.',
    'descending-thoracic-aorta-tte-adult':
      'No exact end-diastolic segment or full vessel study in v4 21A; do not mark a phase-unspecified arch image or descending cross-section without verified landmark.',
    'upper-abdominal-aorta-tte-adult':
      'No exact diastolic timing or segment/orthogonal plane verification on the phase-unspecified 34A. Dedicated abdominal duplex uses a separate outer-wall convention.',
    'pericardial-effusion-size-2d-adult':
      'Approved anatomy depicts no clinical effusion. Additional lesion-specific artwork and actual multiwindow end-diastolic evidence required; no measurement drawn over normal pericardium.',
  };
  const specialScopes: Record<string, string> = {
    'athlete-compacted-myocardium-adult':
      'Young adult competitive athletes with hypertrabeculation; not universal noncompaction criteria or CMR transfer.',
    'atrial-smr-mitral-annulus-ap-adult':
      'Adult atrial secondary MR phenotype; not a single diagnostic measure or transferable annular sizing for intervention.',
    'primary-mr-mitral-lvot-vti-adult':
      'Isolated organic native MR only; no concomitant MS, significant AR, prosthetic or volumetric stroke volume substitution.',
    'rheumatic-mr-jet-length-adult':
      'Adult pathological rheumatic MR evaluation only; separate paediatric criteria and native MR severity quantification.',
    'lv-border-visibility-rest-adult':
      'Resting adult LV border delineation only, with distinct stress protocol and local contrast safety procedures.',
    'lv-border-visibility-stress-adult':
      'Adult stress LV opacification only, distinct assessment before and during stress.',
    'aortic-prosthetic-pvl-extent-adult':
      'Adult aortic prosthetic paravalvular regurgitation only; not native AR, transvalvular jet, or mitral prosthesis.',
    'native-as-vmax-progression-adult':
      'Adult native AS follow-up only; not stress delta, prosthetic valve deterioration, or standalone intervention classification.',
    'ctrcd-gls-relative-decline-adult':
      'Adult longitudinal cardio-oncology GLS surveillance; source editions retain separate clinical thresholds.',
    'ctrcd-lvef-change-adult':
      'Adult historical 2014 cardio-oncology definition; no automatic equivalence to current CTRCD classifications.',
    'hcm-max-wall-thickness-adult': 'Adult HCM-oriented TTE, not athletic or paediatric Z-score or CMR model.',
    'hcm-lvot-gradient-adult':
      'Adult native dynamic LVOT obstruction only, not valvar AS, MR signal or stress protocol.',
    'hcm-midventricular-gradient-adult': 'Adult HCM midventricular obstruction only; not SAM-related LVOT obstruction.',
    'mitral-inflow-respiratory-adult':
      'Adult native mitral inflow respiratory evaluation in indicated pericardial disease; spontaneous respiration only.',
    'tricuspid-inflow-respiratory-adult':
      'Adult native TV pericardial respiratory evaluation; spontaneous respiration only.',
    'native-ts-continuity-adult':
      'Adult native TS, suitable matched flow only; prosthetic area and MS pressure half-time separate.',
    'lv-regional-apical-sparing-adult': 'Adult same-method LV regional longitudinal strain only.',
    'mitral-e-acceleration-af-adult':
      'Adult AF special-population method only; not normal E peak velocity or deceleration time.',
    'lv-e-srivr-adult': 'Adult cardiac transplant special-population method only.',
  };
  const specialHolds: Record<string, string> = {
    'athlete-compacted-myocardium-adult':
      'Actual trabeculated two-layer myocardium and boundary landmarks absent in approved art. Absolute compacted layer phase and measurement convention require separate verification.',
    'atrial-smr-mitral-annulus-ap-adult':
      'Exact AP plane, timing and 2D versus 3D source correspondence not specified in the criteria; no caliper placed on the normal leaflet orifice.',
    'primary-mr-mitral-lvot-vti-adult':
      'Need full comparable mitral forward-flow integral, valid LVOT PW preacceleration integral and exact alignment. E/A peaks or annular flow sampling cannot substitute.',
    'rheumatic-mr-jet-length-adult':
      'Actual rheumatic valve and colour jet absent; source image is not copied. Exact origin and endpoint require source-specific colour cine and specialist review.',
    'lv-border-visibility-rest-adult':
      'No actual undersampled cine or inadequate endocardial border is represented by v4. Do not simulate dropout as a verified indication.',
    'lv-border-visibility-stress-adult':
      'Actual rest and peak stress image quality and specific protocol held; no simulated stress study or agent dosing.',
    'aortic-prosthetic-pvl-extent-adult':
      'No suitable prosthetic short-axis colour cine or valve outer-edge circumference; no native-art surrogate.',
    'native-as-vmax-progression-adult':
      'Two dated, independently acquired comparable valid maximum CW velocities required; no patient tracker, fabricated study pair or decision.',
    'ctrcd-gls-relative-decline-adult':
      'Need valid comparable baseline/follow-up tracking and timing, software and loading conditions; no inferred deformation from stills or patient calculations.',
    'ctrcd-lvef-change-adult':
      'Need comparable valid EF measurements from independent studies; do not generate paired fake traces, patient values or a diagnosis.',
    'hcm-max-wall-thickness-adult':
      'Approved anatomy is not a hypertrophied LV. Actual maximal segment, end-diastolic plane and myocardial borders require lesion-specific acquisition and review.',
    'hcm-lvot-gradient-adult':
      'No SAM or stenotic flow in normal v4 illustration; exact pathological site and alignment and resting/provoked study conditions remain held.',
    'hcm-midventricular-gradient-adult':
      'No pathologic midcavity apposition or jet in approved anatomy; exact localization, timing, complete signal and clinical hemodynamic context require separate review.',
    'mitral-inflow-respiratory-adult':
      'No actual simultaneous respiratory trace and matched cardiac cycles. Exact breath transition and rhythmic validity held; no illustrative clinical percent.',
    'tricuspid-inflow-respiratory-adult':
      'Actual simultaneous respiratory recording, suitable beat pairs and precise gate needed. Do not mix normal respiratory variation and pericardial disease or clinical thresholds.',
    'native-ts-continuity-adult':
      'Actual competent valve stroke volume and native stenotic tricuspid VTI require matched acquisitions and no significant interfering TR/shunt. Source reports competing PHT constants; not choosing one.',
    'lv-regional-apical-sparing-adult':
      'No actual tracked cine, segment outputs, vendor or verified segment grouping; no bullseye or result fabricated.',
    'mitral-e-acceleration-af-adult':
      '2025 table specifies peak acceleration rate but exact validated slope fitting/selection protocol not established in available source. No synthetic slope, estimate or threshold.',
    'lv-e-srivr-adult':
      'Actual time-synchronised three-apical-view strain rate through isovolumic relaxation and valid mitral E recording unavailable; no fake strain-rate trace.',
  };
  for (const method of additional) {
    const specialScope = specialScopes[method.id];
    const specialHold = specialHolds[method.id];
    if (specialScope && specialHold) {
      method.exclusions = [specialScope, 'No automatic reference association or clinical value inferred from artwork.'];
      method.holds.push(hold('specific-acquisition', specialHold));
    }
    const structuralScope = structuralScopes[method.id];
    const structuralHold = structuralHolds[method.id];
    if (structuralScope && structuralHold) {
      method.exclusions = [
        structuralScope,
        'No automatic reference association or clinical value inferred from artwork.',
      ];
      method.holds.push(hold('specific-placement', structuralHold));
    }
    const regurgitationScope = regurgitationScopes[method.id];
    const regurgitationHold = regurgitationHolds[method.id];
    if (regurgitationScope && regurgitationHold) {
      method.exclusions = [
        regurgitationScope,
        'No prosthetic, repair, paediatric, stress, CMR or other lesion transfer; no inferred clinical result.',
      ];
      method.holds.push(hold('lesion-acquisition', regurgitationHold));
    }
    method.requiredFrames = groups[method.id] ?? [];
    if (method.id === 'lv-linear-2d-psax-paediatric') {
      method.population = 'paediatric';
      method.exclusions = [
        'No adult, neonatal or preterm extrapolation; no M-mode use of 2D PHN reference models. Separate age-specific model and acquisition level require review.',
      ];
    }
    if (['native-mr-cw-adult', 'native-ar-cw-adult', 'native-pr-cw-adult'].includes(method.id)) {
      method.exclusions = [
        'Adult native lesion-specific acquisition only. No prosthetic, repair, paediatric or other lesion extrapolation.',
      ];
      method.holds.push(
        hold(
          'lesion-jet',
          'The approved anatomy does not depict a real pathological jet. Exact colour-guided beam placement remains withheld. The independent schematic shows only signal analysis.',
        ),
      );
    }
    if (method.id === 'native-pr-cw-adult')
      method.holds.push(
        hold(
          'decay-index-timing',
          'The PR index requires the complete independently timed diastolic interval; no clinical ECG or exact deceleration fit is supplied. No invented timing or reference threshold.',
        ),
      );
    if (method.id === 'rvot-pw-adult')
      method.holds.push(
        hold(
          'exact-pw-localisation',
          '26A demonstrates the pulmonary valve and bifurcation. A local candidate PW gate is drawn just proximal to the valve; the actual insonation direction, respiratory phase and flow alignment are not supplied and remain held.',
        ),
      );
    if (
      [
        'rvot-psax-proximal-2d-adult',
        'rvot-psax-distal-2d-adult',
        'mpa-2d-adult',
        'rv-wall-subcostal-2d-adult',
      ].includes(method.id)
    )
      method.holds.push(
        hold(
          'end-diastolic-frame',
          'Available candidate images do not verify the required exact end-diastolic plane, site and clinical timing. No caliper is placed on a different phase.',
        ),
      );
    if (['lv-ivrt-te-adult', 'pv-ar-a-adult', 'rv-mpi-pw-adult'].includes(method.id))
      method.holds.push(
        hold(
          'matching',
          'Independent recordings require matched rhythm and cycles; no synthetic clinical difference or ratio may be calculated.',
        ),
      );
    if (['rv-mpi-pw-adult', 'rv-mpi-tdi-adult'].includes(method.id))
      method.holds.push(
        hold(
          'source-unit',
          '2025 right heart Table 3 and formula specify a dimensionless ratio; a Key Points paragraph prints ms. No numeric reference value is imported from this discrepancy; confirm source correction.',
          'source-reviewer',
        ),
      );
    if (method.id === 'tricuspid-inflow-pw-adult')
      method.holds.push(
        hold(
          'precise-gate',
          '2025 right-heart text supports transtricuspid PW but does not state precise leaflet-tip sample placement. 2010 archived right-heart text explicitly localises the gate there; old source is not registered, pending independently checked current acquisition evidence.',
          'source-reviewer',
        ),
      );
    if (method.id.startsWith('pv-'))
      method.holds.push(
        hold(
          'vein-and-rhythm',
          'Exact venous identity and sample direction, distinct complete envelopes and rhythm-specific validity remain pending; do not infer from unlabelled anatomy.',
        ),
      );
    if (method.id === 'lv-flow-propagation-adult')
      method.holds.push(
        hold(
          'colour-mmode',
          'No clinical calibrated colour M-mode acquisition is supplied; exact first-alias interface and distance must be independently reviewed. A 2D still cannot measure propagation velocity.',
        ),
      );
    if (method.technique === 'strain' || method.technique === '3D') {
      method.exclusions = [
        ...method.exclusions,
        'Adult source-specific TTE technique only. No transfer to paediatric, stress, CMR, or systemic RV reference models.',
      ];
      method.holds.push(
        hold(
          'moving-acquisition',
          'Approved 2D stills illustrate anatomy only; the required cine tracking or full volumetric dataset, timing and software output are absent. Do not treat still-image contours as measurements.',
        ),
      );
      if (method.id.startsWith('rv-') && method.technique === 'strain')
        method.holds.push(
          hold(
            'systolic-timing',
            'ASE right-heart May 2025 uses aortic closure language; the November strain consensus depicts pulmonary closure. Exact temporal measurement convention and associated reference occurrence must be independently reconciled; no timed overlay.',
            'source-reviewer',
          ),
        );
      if (method.id === 'la-strain-pp-adult')
        method.holds.push(
          hold(
            'gating',
            'P-wave referenced strain does not apply to atrial fibrillation; no automatic conversion or reference association.',
          ),
        );
    }
    if (method.id.startsWith('rheumatic-ms-')) {
      method.exclusions = [
        'Adult native rheumatic MS only; degenerative MAC, congenital, repair, prosthetic and stress methods are separate.',
      ];
      method.holds.push(
        hold(
          'lesion-geometry',
          'Normal anatomy does not show the diseased leaflet-tip orifice or actual inflow jet. No exact mark placed on it.',
        ),
      );
    }
    if (['native-ts-cw-adult', 'native-ps-cw-adult'].includes(method.id)) {
      method.exclusions = [
        'Adult native valvar stenosis only; prosthetic, repair, conduit, subvalvar, supravalvar and paediatric obstruction are separate.',
      ];
      method.holds.push(
        hold(
          'lesion-jet',
          'The approved anatomy does not establish an actual stenotic Doppler jet; source-specific conceptual analysis only.',
        ),
      );
    }
    if (method.id.startsWith('prosthetic-')) {
      method.exclusions = [
        'Adult prosthetic position and specified intervention only. No native, repair, transposition/conduit or paediatric extrapolation; model, size, implant and study conditions must be matched separately.',
      ];
      method.holds.push(
        hold(
          'prosthesis-geometry',
          'The approved unlabelled artwork is native anatomy. Actual prosthesis geometry, flow site, position and model require separate source and clinical review.',
        ),
      );
    }
    if (method.id === 'right-heart-pressure-adult') {
      method.holds.push(
        hold(
          'component-acquisition',
          'Exact TR jet alignment and independently measured respiratory IVC sequence are not supplied. No pressure estimate may be read from schematic images.',
        ),
      );
    }
    if (method.id === 'native-as-continuity-adult') {
      method.exclusions = [
        'Adult native aortic stenosis only; prosthetic, stress, congenital, paediatric and non-AS stroke-volume methods remain separate.',
      ];
      method.holds.push(
        hold(
          'component-acquisition',
          'Exact LVOT diameter and pre-acceleration PW localisation and the native stenotic CW envelope require independent review. Annular diameter is not an automatic LVOT diameter substitute.',
        ),
      );
    }
    if (method.id === 'ivc-respiratory-dimensions-adult')
      method.holds.push(
        hold(
          'respiratory-pair',
          'Both images must be from the same window and an actual respiratory sequence, not arbitrary 18/35 mixtures. Hepatic vein confluence and RA ostium must be identified before exact placement.',
        ),
      );
    methods.push(method);
  }
  // Previously authored source fields establish these as candidates only, not public edges.
  methods
    .find((m) => m.id === 'rv-fac-adult')
    ?.parameterIds.push('rv-eda', 'rv-esa', 'rv-eda-index', 'rv-esa-index', 'rv-fractional-area-change');
  methods.find((m) => m.id === 'mitral-e-a-adult')?.parameterIds.push('mitral-e-deceleration-time');
  const map = indexDraftMethods(methods);
  for (const binding of legacyViewBindings) {
    const method = map.get(binding.method);
    const loaded = bundle.measurements.get(binding.method);
    const edge = join.forward.get(binding.occurrence)?.[0];
    if (!method || !loaded || edge?.method.method.id !== binding.method)
      throw new Error('Legacy link lost ' + binding.method);
    const original = loaded.method;
    const fact = (field: string, text: string, supports: string): Fact => {
      const references = original.evidence.filter((e) => e.supports.some((s) => s === supports));
      const first = references[0];
      if (!first) throw new Error('Legacy field evidence missing ' + field);
      const convert = (entry: typeof first) => ({
        source: entry.source,
        edition: editions.get(entry.source) ?? 'unresolved',
        locator: entry.locator,
        role: 'review' as const,
        state: 'candidate' as const,
        rights: 'not-checked' as const,
      });
      return {
        field,
        text,
        condition: 'Existing adult TTE pilot content; replacement still requires independent review.',
        evidence: [convert(first), ...references.slice(1).map(convert)],
      };
    };
    method.origin = 'legacy-pilot';
    method.lifecycle = 'draft';
    method.requiredFrames = binding.groups.map((group, i) => ({
      role: 'acquisition-' + String(i + 1),
      alternatives: [group[0], ...group.slice(1)],
    }));
    method.phase = original.phase;
    method.facts = [
      fact('timing', original.timing, 'timing'),
      ...original.steps.map((step, i) => fact('step-' + String(i + 1), step, 'steps')),
      fact('quality', original.qualityCheck, 'qualityCheck'),
    ];
    const row = edge.occurrence;
    const source = row.sources[0];
    if (!source) throw new Error('Legacy source lost');
    method.candidates = [
      {
        occurrence: row.key,
        source,
        edition: editions.get(source) ?? 'unresolved',
        parameter: row.parameter,
        population: 'adult',
        technique: method.technique,
        returnAnchor: row.anchor,
      },
    ];
  }
  const exactCandidateFrames: Record<string, ImagingMethodV2['requiredFrames']> = {
    'aortic-dimensions-adult': [
      { role: 'root-and-ascending-diastolic', alternatives: ['23A'] },
      { role: 'annulus-midsystolic-candidate', alternatives: ['23B'] },
    ],
    'mitral-e-a-adult': [{ role: 'ventricular-filling', alternatives: ['09D'] }],
    'mitral-annular-e-prime-adult': [{ role: 'ventricular-filling', alternatives: ['09D'] }],
  };
  for (const [id, frames] of Object.entries(exactCandidateFrames)) {
    const method = map.get(id);
    if (!method) throw new Error('Missing exact candidate family');
    method.requiredFrames = frames;
  }
  const lvedd = map.get('lvedd-2d-plax-adult');
  if (lvedd) lvedd.requiredFrames = [{ role: 'acquisition-1', alternatives: ['01A'] }];
  const fac = map.get('rv-fac-adult');
  if (fac)
    fac.requiredFrames = [
      { role: 'end-diastolic', alternatives: ['13A'] },
      { role: 'end-systolic', alternatives: ['13C'] },
    ];
  const nativeAv = map.get('av-vmax-adult');
  if (nativeAv) {
    nativeAv.exclusions = [
      'Adult native AS only; prosthetic gradients, stress measures, congenital and paediatric obstruction require separate methods.',
    ];
    nativeAv.holds.push(
      hold(
        'jet-localisation',
        'The approved anatomy shows a local axis, not the actual stenotic jet; confirm multiwindow colour-guided alignment and separate other systolic jets.',
      ),
    );
  }
  const pv = map.get('pulmonary-venous-flow-adult');
  if (pv) {
    pv.requiredFrames = [{ role: 'localisation-candidate', alternatives: ['29A'] }];
    pv.holds.push(
      hold('filter-unit', 'The source frequency unit is unresolved. Do not silently substitute Hz.', 'source-reviewer'),
      hold(
        'ar-duration-reference',
        'No exact isolated Ar duration reference occurrence in registry; Ar−A and neonatal pulmonary vein velocity are not substitutes.',
      ),
      hold('signal', 'Independent original spectral trace and reviewed ECG/axes/baseline absent.'),
    );
    // Extract the editor-provided draft fixture as a private source-check task, not new verified advice.
    const text = brief.toString('utf8');
    const section = text.split('### Worked authoring fixture · pulmonary venous flow')[1]?.split('## 7.')[0];
    if (!section) throw new Error('Pulmonary venous draft fixture missing');
    const lines = section.split('\n').filter((line) => /^\| (Acquisition|Settings|Signal) \|/.test(line));
    for (const line of lines) {
      const parts = line.split('|');
      const field = parts[1]?.trim().toLowerCase();
      const description = parts[2]?.trim();
      if (field && description)
        pv.facts.push({
          field,
          text: description,
          condition: 'Handoff draft only; not verified and not transferable across editions.',
          evidence: [
            {
              source: 'ase-2025-diastolic-function',
              edition: '2025',
              locator: 'PV inflow, journal page 543 (handoff locator)',
              role: 'review',
              state: 'held',
              rights: 'not-checked',
            },
          ],
        });
    }
  }
  if (checkedFields)
    for (const [id, facts] of Object.entries(checkedFields.fields)) {
      const method = map.get(id);
      if (!method) throw new Error('Unknown source-check method ' + id);
      method.facts.push(...facts);
      if (id === 'mitral-e-a-adult')
        method.holds.push(
          hold(
            'filter-unit',
            'Numerical wall-filter unit is unresolved in the original publication. No numeric setting provided.',
            'source-reviewer',
          ),
        );
    }
  const notes = checkedFields?.acquisitions ?? [];
  const knownViews = new Set(manifest.views.map((v) => v.id));
  validateAcquisitionNotes(notes, knownViews);
  const context = { manifest, parameters: new Set(bundle.parameters.keys()), editions, occurrences: join.occurrences };
  const validated = methods.map((m) => parseMethodDraft(m, context));
  return {
    methods: validated,
    inventory,
    viewHolds: manifest.views.map((v) => ({
      sourceNotes: checkedFields?.acquisitions?.filter((note) => note.view === v.id) ?? [],
      view: v.id,
      title: v.title,
      frames: v.frames.map((f) => f.id),
      hold:
        v.id === '46'
          ? 'Paediatric method, exact geometry and age/technique-specific evidence review required; no adult transfer.'
          : 'Source candidate notes, exact structure regions and quiz records require independent clinical review for this precise plane and population.',
      owner: 'echo-sme',
    })),
  };
}
if (process.argv[2]) {
  const manifest = JSON.parse(
    readFileSync('.valvia-reports/private-imaging/artwork/manifest.json', 'utf8'),
  ) as ImagingManifest;
  const checked = process.argv[3]
    ? (JSON.parse(readFileSync(privateInput(process.argv[3]), 'utf8')) as {
        fields: Record<string, Fact[]>;
        acquisitions?: AcquisitionNote[];
      })
    : undefined;
  const result = methodIntake(process.argv[2], manifest, checked);
  writeFileSync(
    privateOutput('.valvia-reports/private-imaging/method-authoring.json'),
    JSON.stringify(result, null, 2) + '\n',
  );
  process.stdout.write(
    JSON.stringify({
      methods: result.methods.length,
      parameters: result.inventory.registeredParameters,
      heldViews: result.viewHolds.length,
    }) + '\n',
  );
}
