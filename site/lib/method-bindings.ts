/**
 * The keys are live Reference topic/block IDs and rendered row anchors. Each block pins its
 * source edition. A code is a method from the sealed TTE release. A pair joined by + denotes
 * two valid methods for a single row in display order. Lowercase decisions describe known
 * gaps and never create links. Unlisted rows, including newly added ones, remain plain text.
 *
 * The same parameter can change meaning with the block and the occurrence within it.
 * Do not turn this into a parameter-name dictionary.
 */
export const gaps = {
  planes: 'The source uses 2D mass. The illustrated methods use linear dimensions or 3D.',
  'colour-tdi': 'Colour-coded tissue Doppler needs a separate example from pulsed tissue Doppler.',
  stress: 'No exact stress protocol and measurement combination.',
  'nonstandard-flow': 'This criterion calls for confirmation beyond standard Doppler.',
  serial: 'The absolute peak velocity example does not illustrate annual progression.',
  'tricuspid-pht': 'No native tricuspid pressure half-time illustration.',
  duct: 'The illustrated PDA example shows shunt direction without a numerical fraction.',
  age: 'No illustrated method matching this age group.',
  prosthesis: 'No illustrated method matching this prosthesis and measurement.',
  'post-repair': 'No matching illustrated post-repair method for this parameter and technique.',
  'repaired-tof': 'No matching post-repair Tetralogy of Fallot method.',
  protocol: 'An exercise protocol target outside the illustrated image measurements.',
  missing: 'No matching TTE acquisition in this release.',
};
export interface MethodBlock {
  source: string;
  routes: Record<string, string>;
}
function source(edition: string, routes: Record<string, string>): MethodBlock {
  return { source: edition, routes };
}
export const methodBindings: Readonly<Record<string, MethodBlock>> = {
  'lv-dimensions-and-volumes/normal-values-2d': source('ase-eacvi-2015-chamber-quantification', {
    'p-lvedd': 'M01',
    'p-lvesd': 'M08',
    'p-lv-edv': 'M10',
    'p-lv-esv': 'M10',
    'p-lv-edv-index': 'L04',
    'p-lv-esv-index': 'L04',
  }),
  'lv-dimensions-and-volumes/severity-partitions': source('ase-eacvi-2015-chamber-quantification', {
    'severity-partitions--lvedd--1': 'M01',
    'severity-partitions--lvedd--2': 'M01',
    'p-lvedd-index': 'L01',
    'severity-partitions--lvedd-index--4': 'L01',
    'severity-partitions--lvesd--5': 'M08',
    'severity-partitions--lvesd--6': 'M08',
    'p-lvesd-index': 'L01',
    'severity-partitions--lvesd-index--8': 'L01',
    'severity-partitions--lv-edv--9': 'M10',
    'severity-partitions--lv-edv--10': 'M10',
    'severity-partitions--lv-edv-index--11': 'L04',
    'severity-partitions--lv-edv-index--12': 'L04',
    'severity-partitions--lv-esv--13': 'M10',
    'severity-partitions--lv-esv--14': 'M10',
    'severity-partitions--lv-esv-index--15': 'L04',
    'severity-partitions--lv-esv-index--16': 'L04',
  }),
  'lv-wall-thickness-mass-and-geometry/linear-method': source('ase-eacvi-2015-chamber-quantification', {
    'p-lv-mass': 'L02',
    'p-lv-mass-index': 'L02',
    'p-relative-wall-thickness': 'L02',
    'p-septal-wall-thickness': 'M09',
    'p-posterior-wall-thickness': 'M09',
  }),
  'lv-wall-thickness-mass-and-geometry/two-d-method': source('ase-eacvi-2015-chamber-quantification', {
    'two-d-method--lv-mass--1': 'planes',
    'two-d-method--lv-mass-index--2': 'planes',
  }),
  'lv-wall-thickness-mass-and-geometry/severity-partitions-linear': source('ase-eacvi-2015-chamber-quantification', {
    'severity-partitions-linear--septal-wall-thickness--1': 'M09',
    'severity-partitions-linear--septal-wall-thickness--2': 'M09',
    'severity-partitions-linear--posterior-wall-thickness--3': 'M09',
    'severity-partitions-linear--posterior-wall-thickness--4': 'M09',
    'severity-partitions-linear--lv-mass--5': 'L02',
    'severity-partitions-linear--lv-mass--6': 'L02',
    'severity-partitions-linear--lv-mass-index--7': 'L02',
    'severity-partitions-linear--lv-mass-index--8': 'L02',
  }),
  'lv-wall-thickness-mass-and-geometry/severity-partitions-2d': source('ase-eacvi-2015-chamber-quantification', {
    'severity-partitions-2d--lv-mass--1': 'planes',
    'severity-partitions-2d--lv-mass--2': 'planes',
    'severity-partitions-2d--lv-mass-index--3': 'planes',
    'severity-partitions-2d--lv-mass-index--4': 'planes',
  }),
  'lv-wall-thickness-mass-and-geometry/severity-height-rwt': source('eacvi-ase-2015-hypertension', {
    'p-lv-mass-height-index': 'L02',
    'severity-height-rwt--lv-mass-height-index--2': 'L02',
    'severity-height-rwt--relative-wall-thickness--3': 'L02',
    'severity-height-rwt--relative-wall-thickness--4': 'L02',
  }),
  'lv-wall-thickness-mass-and-geometry/lvm-3d-european': source('eacvi-ase-2015-hypertension', {
    'p-lv-mass-index-3d': 'L03',
  }),
  'lv-wall-thickness-mass-and-geometry/lvm-3d-japanese': source('eacvi-ase-2015-hypertension', {
    'lvm-3d-japanese--lv-mass-index-3d--1': 'L03',
  }),
  'lv-global-systolic-function/lvef-grading': source('ase-eacvi-2015-chamber-quantification', {
    'p-lvef': 'M10',
    'lvef-grading--lvef--2': 'M10',
  }),
  'left-atrium/la-volume-grading': source('ase-eacvi-2015-chamber-quantification', {
    'p-la-volume-index': 'M03',
  }),
  'left-atrium/la-ap-diameter-normal': source('ase-eacvi-2015-chamber-quantification', {
    'p-la-diameter': 'M15',
  }),
  'rv-dimensions/normal-values': source('ase-eacvi-2015-chamber-quantification', {
    'p-rv-basal-diameter': 'M11',
    'p-rv-mid-diameter': 'M11',
    'p-rv-longitudinal-diameter': 'M11',
    'p-rvot-plax-diameter': 'M18',
    'p-rvot-proximal-diameter': 'R05',
    'p-rvot-distal-diameter': 'R05',
    'p-rv-wall-thickness': 'R04',
    'p-rv-eda': 'R02',
    'p-rv-eda-index': 'R02',
    'p-rv-edv-index': 'R16',
    'p-rv-esv-index': 'R16',
  }),
  'rv-dimensions/ase-2025-grading': source('ase-2025-right-heart', {
    'ase-2025-grading--rv-basal-diameter--1': 'M11',
    'p-rv-basal-diameter-index': 'R01',
    'ase-2025-grading--rv-mid-diameter--3': 'M11',
    'ase-2025-grading--rv-longitudinal-diameter--4': 'M11',
    'ase-2025-grading--rvot-plax-diameter--5': 'M18',
    'ase-2025-grading--rvot-proximal-diameter--6': 'R05',
    'ase-2025-grading--rvot-distal-diameter--7': 'R05',
    'ase-2025-grading--rv-wall-thickness--8': 'R04',
    'p-rv-esa': 'R02',
    'p-rv-esa-index': 'R02',
    'ase-2025-grading--rv-eda--11': 'R02',
    'ase-2025-grading--rv-eda-index--12': 'R02',
    'p-rv-esv-3d': 'R16',
    'ase-2025-grading--rv-esv-index--14': 'R16',
    'p-rv-edv-3d': 'R16',
    'ase-2025-grading--rv-edv-index--16': 'R16',
    'p-pa-diameter': 'R06',
  }),
  'rv-systolic-function/abnormality-thresholds': source('ase-eacvi-2015-chamber-quantification', {
    'p-tapse': 'M05',
    'p-tricuspid-annular-s-prime': 'M19',
    'abnormality-thresholds--tricuspid-annular-s-prime--3': 'colour-tdi',
    'p-rv-fractional-area-change': 'M04',
    'p-rv-free-wall-strain': 'R13',
    'p-rv-3d-ef': 'R16',
    'p-rv-mpi': 'R08',
    'abnormality-thresholds--rv-mpi--8': 'S10',
  }),
  'rv-systolic-function/ase-2025-grading': source('ase-2025-right-heart', {
    'ase-2025-grading--tapse--1': 'M05',
    'ase-2025-grading--tricuspid-annular-s-prime--2': 'M19',
    'p-rv-mpi-tissue-doppler': 'S10',
    'p-rv-mpi-pulsed-doppler': 'R08',
    'ase-2025-grading--rv-fractional-area-change--5': 'M04',
    'ase-2025-grading--rv-3d-ef--6': 'R16',
    'ase-2025-grading--rv-free-wall-strain--7': 'R13',
    'p-rv-global-longitudinal-strain': 'R13',
  }),
  'right-atrium/ra-size-grading': source('ase-2025-right-heart', {
    'p-ra-major-dimension': 'M12',
    'p-ra-minor-dimension': 'M12',
    'p-ra-area': 'M12',
    'p-ra-volume-index-disks': 'R17',
    'p-ra-volume-index-area-length': 'R17',
    'p-ra-esv-index-3d': 'R17',
    'p-ra-edv-index-3d': 'R17',
  }),
  'contrast-echocardiography/uea-indications': source('ase-2018-ultrasound-enhancing-agents', {
    'p-nonvisualised-lv-segments': 'L07',
    'uea-indications--nonvisualised-lv-segments--2': 'stress',
  }),
  'inferior-vena-cava-and-ra-pressure-estimation/ivc-special': source('ase-2025-right-heart', {
    'p-ivc-diameter': 'R07',
  }),
  'myocardial-deformation/lv-gls': source('ase-2025-strain', {
    'p-lv-gls': 'S13',
  }),
  'myocardial-deformation/rv-and-la-strain': source('ase-2025-strain', {
    'p-rv-free-wall-strain': 'R13',
    'rv-and-la-strain--rv-free-wall-strain--2': 'R13',
    'p-la-reservoir-strain': 'S14',
    'rv-and-la-strain--la-reservoir-strain--4': 'S14',
  }),
  'diastolic-parameters/normal-ranges-by-age': source('ase-2025-diastolic-function', {
    'p-mitral-e-velocity': 'M06',
    'p-mitral-a-velocity': 'M06',
    'p-mitral-e-a-ratio': 'M06',
    'p-e-prime-lateral': 'M07',
    'p-e-prime-septal': 'M07',
    'p-e-prime-average': 'D06',
    'p-e-over-e-prime-lateral': 'D06',
    'p-e-over-e-prime-septal': 'D06',
    'p-e-over-e-prime-average': 'D06',
    'p-la-volume-index': 'M03',
    'p-tr-velocity': 'S04',
    'p-la-reservoir-strain': 'S14',
  }),
  'diastolic-dysfunction-grading/reduced-relaxation': source('ase-2025-diastolic-function', {
    'p-e-prime-septal': 'M07',
    'p-e-prime-lateral': 'M07',
    'p-e-prime-average': 'D06',
  }),
  'diastolic-dysfunction-grading/lap-markers': source('ase-2025-diastolic-function', {
    'p-e-over-e-prime-average': 'D06',
    'p-la-reservoir-strain': 'S14',
    'p-mitral-e-a-ratio': 'M06',
    'lap-markers--mitral-e-a-ratio--4': 'M06',
    'p-la-volume-index': 'M03',
  }),
  'diastolic-special-populations/af': source('ase-2025-diastolic-function', {
    'p-mitral-e-deceleration-time': 'M06',
    'p-mitral-e-acceleration-rate': 'D04',
    'p-ivrt': 'S09',
    'p-pulmonary-vein-d-deceleration-time': 'D02',
    'p-e-vp-ratio': 'D01',
    'p-e-over-e-prime-septal': 'D06',
    'p-tr-velocity': 'S04',
  }),
  'diastolic-special-populations/sinus-tachycardia': source('ase-2025-diastolic-function', {
    'sinus-tachycardia--ivrt--1': 'S09',
    'p-pulmonary-vein-systolic-filling-fraction': 'D02',
    'p-e-over-e-prime-average': 'D06',
  }),
  'diastolic-special-populations/hcm': source('ase-2025-diastolic-function', {
    'hcm--e-over-e-prime-average--1': 'D06',
    'p-ar-a-duration': 'D03',
    'hcm--tr-velocity--3': 'S04',
    'p-la-volume-index': 'M03',
  }),
  'diastolic-special-populations/restrictive': source('ase-2025-diastolic-function', {
    'restrictive--e-over-e-prime-average--1': 'D06',
    'restrictive--mitral-e-deceleration-time--2': 'M06',
    'p-mitral-e-a-ratio': 'M06',
    'restrictive--ivrt--4': 'S09',
  }),
  'diastolic-special-populations/ph': source('ase-2025-diastolic-function', {
    'ph--mitral-e-a-ratio--1': 'M06',
    'ph--mitral-e-a-ratio--2': 'M06',
    'p-e-over-e-prime-lateral': 'D06',
    'ph--la-volume-index--4': 'M03',
    'p-la-reservoir-strain': 'S14',
  }),
  'diastolic-special-populations/mitral-stenosis': source('ase-2025-diastolic-function', {
    'mitral-stenosis--ivrt--1': 'S09',
    'p-mitral-a-velocity': 'M06',
    'p-ivrt-te-e-prime-ratio': 'D07',
  }),
  'diastolic-special-populations/mitral-regurgitation': source('ase-2025-diastolic-function', {
    'mitral-regurgitation--ivrt--1': 'S09',
    'mitral-regurgitation--ar-a-duration--2': 'D03',
    'mitral-regurgitation--ivrt-te-e-prime-ratio--3': 'D07',
    'mitral-regurgitation--e-over-e-prime-average--4': 'D06',
  }),
  'diastolic-special-populations/mac': source('ase-2025-diastolic-function', {
    'mac--mitral-e-a-ratio--1': 'M06',
    'mac--mitral-e-a-ratio--2': 'M06',
    'mac--ivrt--3': 'S09',
    'mac--ivrt--4': 'S09',
  }),
  'diastolic-special-populations/lvad': source('ase-2025-diastolic-function', {
    'lvad--mitral-e-a-ratio--1': 'M06',
    'p-rap': 'R07',
    'p-spap': 'R09',
    'lvad--e-over-e-prime-average--4': 'D06',
    'lvad--e-over-e-prime-septal--5': 'D06',
    'lvad--la-volume-index--6': 'M03',
  }),
  'diastolic-special-populations/transplant': source('ase-2025-diastolic-function', {
    'transplant--e-over-e-prime-average--1': 'D06',
    'transplant--e-over-e-prime-average--2': 'D06',
    'p-e-srivr-ratio': 'D08',
    'transplant--e-srivr-ratio--4': 'D08',
    'transplant--tr-velocity--5': 'S04',
    'transplant--tr-velocity--6': 'S04',
  }),
  'hfpef-diagnosis/hfpef-echo': source('ase-2025-diastolic-function', {
    'p-lvef': 'M10',
    'p-la-volume-index': 'M03',
    'p-lv-mass-index': 'L02',
    'hfpef-echo--lv-mass-index--4': 'L02',
    'p-e-over-e-prime-average': 'D06',
    'p-e-prime-average': 'D06',
  }),
  'diastolic-stress-echocardiography/abnormal-test': source('ase-2025-diastolic-function', {
    'p-e-over-e-prime-average': 'X07',
    'p-e-over-e-prime-septal': 'stress',
    'p-tr-velocity': 'X07',
  }),
  'diastolic-stress-echocardiography/normal-test': source('ase-2025-diastolic-function', {
    'normal-test--e-over-e-prime-average--1': 'X07',
    'normal-test--tr-velocity--2': 'X07',
  }),
  'aortic-stenosis-severity-grading/severity-grading': source('eacvi-ase-2017-aortic-stenosis', {
    'p-av-peak-velocity': 'S03',
    'p-aortic-mean-gradient': 'S03',
    'p-aortic-valve-area': 'F02',
    'p-aortic-valve-area-index': 'F02',
    'p-av-velocity-ratio': 'F02',
  }),
  'aortic-stenosis-severity-grading/esc-severe-criteria': source('esc-eacts-2025-vhd', {
    'esc-severe-criteria--aortic-mean-gradient--1': 'S03',
    'esc-severe-criteria--av-peak-velocity--2': 'S03',
    'esc-severe-criteria--aortic-valve-area--3': 'F02',
    'esc-severe-criteria--aortic-valve-area-index--4': 'F02',
  }),
  'aortic-stenosis-severity-grading/esc-moderate-definition': source('esc-eacts-2025-vhd', {
    'esc-moderate-definition--aortic-valve-area--1': 'F02',
    'esc-moderate-definition--aortic-mean-gradient--2': 'S03',
  }),
  'classical-low-flow-low-gradient-as/definition': source('eacvi-ase-2017-aortic-stenosis', {
    'p-aortic-valve-area': 'F02',
    'p-aortic-mean-gradient': 'S03',
    'p-lvef': 'M10',
    'p-stroke-volume-index': 'F01',
  }),
  'classical-low-flow-low-gradient-as/dse': source('eacvi-ase-2017-aortic-stenosis', {
    'dse--aortic-valve-area--1': 'X06',
    'p-av-peak-velocity': 'stress',
    'dse--aortic-mean-gradient--3': 'stress',
    'p-stroke-volume-increase-with-stress': 'X06',
  }),
  'classical-low-flow-low-gradient-as/esc-definition': source('esc-eacts-2025-vhd', {
    'esc-definition--aortic-mean-gradient--1': 'S03',
    'esc-definition--aortic-valve-area--2': 'F02',
    'esc-definition--stroke-volume-index--3': 'F01',
    'esc-definition--lvef--4': 'M10',
  }),
  'classical-low-flow-low-gradient-as/dobutamine-stress': source('esc-eacts-2025-vhd', {
    'p-dse-stroke-volume-increase': 'X06',
    'dobutamine-stress--aortic-valve-area--2': 'X06',
  }),
  'paradoxical-low-flow-low-gradient-as/definition': source('eacvi-ase-2017-aortic-stenosis', {
    'p-stroke-volume-index': 'F01',
  }),
  'paradoxical-low-flow-low-gradient-as/likelihood': source('eacvi-ase-2017-aortic-stenosis', {
    'p-aortic-mean-gradient': 'S03',
    'p-aortic-valve-area': 'F02',
    'likelihood--stroke-volume-index--3': 'nonstandard-flow',
  }),
  'paradoxical-low-flow-low-gradient-as/paradoxical-definition': source('esc-eacts-2025-vhd', {
    'paradoxical-definition--aortic-mean-gradient--1': 'S03',
    'paradoxical-definition--aortic-valve-area--2': 'F02',
    'paradoxical-definition--stroke-volume-index--3': 'F01',
    'p-lvef': 'M10',
  }),
  'paradoxical-low-flow-low-gradient-as/normal-flow-definition': source('esc-eacts-2025-vhd', {
    'normal-flow-definition--aortic-mean-gradient--1': 'S03',
    'normal-flow-definition--aortic-valve-area--2': 'F02',
    'normal-flow-definition--stroke-volume-index--3': 'F01',
    'normal-flow-definition--lvef--4': 'M10',
  }),
  'paradoxical-low-flow-low-gradient-as/upper-normal-flow': source('esc-eacts-2025-vhd', {
    'upper-normal-flow--stroke-volume-index--1': 'F01',
  }),
  'aortic-stenosis-discordant-grading/flow-status': source('eacvi-ase-2017-aortic-stenosis', {
    'p-stroke-volume-index': 'F01',
    'flow-status--stroke-volume-index--2': 'F01',
  }),
  'aortic-stenosis-discordant-grading/discordant-high-gradient': source('esc-eacts-2025-vhd', {
    'p-aortic-mean-gradient': 'S03',
    'p-aortic-valve-area': 'F02',
  }),
  'aortic-stenosis-discordant-grading/supportive-parameters': source('esc-eacts-2025-vhd', {
    'p-av-velocity-ratio': 'F02',
  }),
  'asymptomatic-severe-as/decision-markers': source('eacvi-ase-2017-aortic-stenosis', {
    'p-av-peak-velocity': 'S03',
    'p-aortic-mean-gradient-increase': 'X05',
  }),
  'asymptomatic-severe-as/intervention-triggers': source('esc-eacts-2025-vhd', {
    'p-lvef': 'M10',
    'intervention-triggers--lvef--2': 'M10',
    'p-aortic-mean-gradient': 'S03',
    'intervention-triggers--av-peak-velocity--4': 'S03',
    'p-av-peak-velocity-progression': 'serial',
  }),
  'aortic-regurgitation-severity-grading/quantitative-grading': source('ase-2017-native-regurgitation', {
    'p-regurgitant-volume': 'V03+V25',
    'p-regurgitant-fraction': 'V25',
    'p-eroa': 'V03',
  }),
  'aortic-regurgitation-severity-grading/central-jet-ratios': source('ase-2017-native-regurgitation', {
    'p-ar-jet-width-to-lvot-width': 'V16',
    'p-ar-jet-area-to-lvot-area': 'V16',
  }),
  'aortic-regurgitation-severity-grading/semiquantitative-grading': source('ase-2017-native-regurgitation', {
    'p-vena-contracta-width': 'V16',
    'p-pressure-half-time': 'S23',
  }),
  'aortic-regurgitation-severity-grading/esc-severe-ar-semiquantitative': source('esc-eacts-2025-vhd', {
    'esc-severe-ar-semiquantitative--vena-contracta-width--1': 'V16',
    'esc-severe-ar-semiquantitative--pressure-half-time--2': 'S23',
    'esc-severe-ar-semiquantitative--ar-jet-width-to-lvot-width--3': 'V16',
    'p-descending-aorta-end-diastolic-reversal-velocity': 'S08',
  }),
  'aortic-regurgitation-severity-grading/esc-severe-ar-quantitative': source('esc-eacts-2025-vhd', {
    'esc-severe-ar-quantitative--eroa--1': 'V03',
    'esc-severe-ar-quantitative--regurgitant-volume--2': 'V03+V25',
    'esc-severe-ar-quantitative--regurgitant-fraction--3': 'V25',
  }),
  'aortic-regurgitation-intervention-thresholds/class-i': source('esc-eacts-2025-vhd', {
    'p-lvesd': 'M08',
    'p-lvesd-index': 'L01',
    'p-lvef': 'M10',
  }),
  'aortic-regurgitation-intervention-thresholds/class-iib': source('esc-eacts-2025-vhd', {
    'class-iib--lvesd-index--1': 'L01',
    'p-lv-esv-index': 'L04',
    'class-iib--lvef--4': 'M10',
    'p-lvedd': 'M01',
  }),
  'mr-mechanism-and-aetiology/mvp': source('ase-2017-native-regurgitation', {
    'p-mitral-leaflet-displacement': 'V13',
  }),
  'primary-mr-severity-grading/quantitative-grading': source('ase-2017-native-regurgitation', {
    'p-eroa': 'V01',
    'p-regurgitant-volume': 'V01+V23',
    'p-regurgitant-fraction': 'V23',
  }),
  'primary-mr-severity-grading/semiquantitative-grading': source('ase-2017-native-regurgitation', {
    'p-vena-contracta-width': 'V05',
    'p-pisa-radius': 'V01',
    'p-mitral-e-velocity': 'M06',
  }),
  'primary-mr-severity-grading/esc-severe-criteria': source('esc-eacts-2025-vhd', {
    'esc-severe-criteria--vena-contracta-width--1': 'V05',
    'esc-severe-criteria--mitral-e-velocity--2': 'M06',
    'p-mitral-lvot-vti-ratio': 'V08',
    'esc-severe-criteria--eroa--4': 'V01',
    'esc-severe-criteria--regurgitant-volume--5': 'V01+V23',
    'esc-severe-criteria--regurgitant-fraction--6': 'V23',
  }),
  'primary-mr-intervention-thresholds/lv-dysfunction': source('esc-eacts-2025-vhd', {
    'p-lvesd': 'M08',
    'p-lvesd-index': 'L01',
    'p-lvef': 'M10',
  }),
  'primary-mr-intervention-thresholds/risk-markers': source('esc-eacts-2025-vhd', {
    'p-spap': 'R09',
    'p-la-volume-index': 'M03',
    'p-la-diameter': 'M15',
  }),
  'ventricular-secondary-mr-severity-grading/secondary-eroa': source('ase-2017-native-regurgitation', {
    'p-eroa': 'V01',
    'secondary-eroa--eroa--2': 'V01',
  }),
  'ventricular-secondary-mr-severity-grading/esc-severe-smr': source('esc-eacts-2025-vhd', {
    'esc-severe-smr--eroa--1': 'V01',
    'p-regurgitant-volume': 'V01+V23',
  }),
  'atrial-secondary-mr/key-criteria': source('esc-eacts-2025-vhd', {
    'p-lvef': 'M10',
    'p-lvedd': 'M01',
    'key-criteria--lvedd--3': 'M01',
    'p-lv-edv-index': 'L04',
    'key-criteria--lv-edv-index--5': 'L04',
    'p-mitral-annulus-ap-diameter': 'V12',
    'p-la-volume-index': 'M03',
  }),
  'secondary-mr-intervention-criteria/surgical-repair-limit': source('esc-eacts-2025-vhd', {
    'p-mitral-tenting-area-index': 'V14',
  }),
  'rheumatic-ms-severity-grading/ms-severity': source('ase-2023-rheumatic-heart-disease', {
    'p-mitral-valve-area': 'V15',
    'p-pressure-half-time': 'S15',
    'p-mitral-mean-gradient': 'S15',
    'p-spap': 'R09',
  }),
  'rheumatic-ms-severity-grading/clinically-severe': source('esc-eacts-2025-vhd', {
    'clinically-severe--mitral-valve-area--1': 'V15',
  }),
  'rheumatic-ms-severity-grading/low-gradient-severe': source('esc-eacts-2025-vhd', {
    'low-gradient-severe--mitral-valve-area--1': 'V15',
    'low-gradient-severe--mitral-mean-gradient--2': 'S15',
  }),
  'mitral-stenosis-intervention-thresholds/asymptomatic-pmc': source('esc-eacts-2025-vhd', {
    'p-spap': 'R09',
  }),
  'tr-severity-grading/quantitative-grading': source('ase-2017-native-regurgitation', {
    'p-eroa': 'V02',
    'p-regurgitant-volume': 'V02',
  }),
  'tr-severity-grading/semiquantitative-grading': source('ase-2017-native-regurgitation', {
    'p-vena-contracta-width': 'V06',
    'p-pisa-radius': 'V02',
    'p-colour-jet-area': 'V18',
    'p-vena-contracta-area': 'V06',
    'p-ivc-diameter': 'R07',
    'p-tricuspid-e-velocity': 'S11',
  }),
  'tr-severity-grading/esc-severe-criteria': source('esc-eacts-2025-vhd', {
    'esc-severe-criteria--pisa-radius--1': 'V02',
    'esc-severe-criteria--vena-contracta-width--2': 'V06',
    'esc-severe-criteria--eroa--3': 'V02',
    'esc-severe-criteria--regurgitant-volume--4': 'V02+V24',
    'p-regurgitant-fraction': 'V24',
    'esc-severe-criteria--vena-contracta-area--6': 'V06',
  }),
  'tr-intervention-thresholds/annulus-dilatation': source('esc-eacts-2025-vhd', {
    'p-tricuspid-annulus-diameter': 'M16',
    'p-tricuspid-annulus-index': 'M16',
  }),
  'tr-intervention-thresholds/rv-dilatation': source('esc-eacts-2025-vhd', {
    'p-rv-basal-diameter-index': 'R01',
    'p-rv-mid-diameter-index': 'R01',
    'rv-dilatation--tricuspid-annulus-index--3': 'M16',
    'p-rv-edv-index': 'R16',
    'p-rv-esv-index': 'R16',
  }),
  'tr-intervention-thresholds/rv-dysfunction': source('esc-eacts-2025-vhd', {
    'p-tapse': 'M05',
    'p-tricuspid-annular-s-prime': 'M19',
    'p-rv-free-wall-strain': 'R13',
    'p-rv-global-longitudinal-strain': 'R13',
    'p-rv-3d-ef': 'R16',
    'p-rv-fractional-area-change': 'M04',
  }),
  'tricuspid-stenosis-grading/significant-ts': source('eae-ase-2009-valve-stenosis', {
    'p-tricuspid-mean-gradient': 'S16',
    'p-tricuspid-inflow-vti': 'S16',
    'p-pressure-half-time': 'tricuspid-pht',
    'p-tricuspid-valve-area': 'V09',
  }),
  'pulmonary-stenosis-grading/severity-grading': source('eae-ase-2009-valve-stenosis', {
    'p-pulmonary-peak-velocity': 'S17',
    'p-pulmonary-peak-gradient': 'S17',
  }),
  'pulmonary-regurgitation-grading/doppler-grading': source('ase-2017-native-regurgitation', {
    'p-regurgitant-fraction': 'V26',
    'p-pr-jet-width-to-annulus': 'V19',
    'p-pr-index': 'V10',
    'p-pr-deceleration-time': 'V10',
    'p-pressure-half-time': 'V10',
  }),
  'endocarditis-surgical-thresholds/vegetation-size': source('ase-2016-cardiac-source-of-embolism', {
    'p-vegetation-size': 'L10',
    'vegetation-size--vegetation-size--2': 'L10',
  }),
  'endocarditis-surgical-thresholds/esc-vegetation-size': source('esc-2023-endocarditis', {
    'p-vegetation-length': 'L10',
    'esc-vegetation-size--vegetation-length--2': 'L10',
  }),
  'rheumatic-heart-disease-criteria/carditis': source('ase-2023-rheumatic-heart-disease', {
    'p-mr-peak-velocity': 'S22',
    'carditis--mr-peak-velocity--2': 'age',
    'p-ar-peak-velocity': 'S23',
    'carditis--ar-peak-velocity--4': 'age',
  }),
  'rheumatic-heart-disease-criteria/pathological-mr': source('ase-2023-rheumatic-heart-disease', {
    'p-mr-jet-length': 'V07',
    'pathological-mr--mr-jet-length--2': 'age',
    'pathological-mr--mr-peak-velocity--3': 'S22',
    'pathological-mr--mr-peak-velocity--4': 'age',
  }),
  'prosthetic-aortic-valve-obstruction-grading/all-aortic-prostheses': source('ase-2024-prosthetic-valves', {
    'p-prosthetic-acceleration-time': 'S18',
    'p-at-et-ratio': 'S18',
    'p-av-peak-velocity': 'S18',
  }),
  'prosthetic-aortic-valve-obstruction-grading/savr': source('ase-2024-prosthetic-valves', {
    'p-aortic-mean-gradient': 'S18',
    'p-av-velocity-ratio': 'F05',
  }),
  'prosthetic-aortic-valve-ppm/bmi-below-30': source('ase-2024-prosthetic-valves', {
    'p-eoa-index': 'F05',
  }),
  'prosthetic-aortic-valve-ppm/bmi-30-or-more': source('ase-2024-prosthetic-valves', {
    'bmi-30-or-more--eoa-index--1': 'F05',
  }),
  'prosthetic-aortic-valve-regurgitation-grading/severity-grading': source('ase-2024-prosthetic-valves', {
    'p-ar-jet-width-to-lvot-width': 'V22',
    'p-vena-contracta-width': 'V22',
    'p-vena-contracta-area': 'V22',
    'p-pvl-circumferential-extent': 'V17',
    'p-pressure-half-time': 'prosthesis',
    'p-regurgitant-volume': 'V25',
    'p-regurgitant-fraction': 'V25',
  }),
  'prosthetic-mitral-valve-obstruction-grading/stenosis-grading': source('ase-2024-prosthetic-valves', {
    'p-mitral-peak-velocity': 'S19',
    'p-mitral-mean-gradient': 'S19',
    'p-prosthetic-mitral-vti-ratio': 'F06',
    'p-prosthetic-eoa': 'F06',
    'p-pressure-half-time': 'prosthesis',
  }),
  'prosthetic-mitral-valve-regurgitation-grading/severity-grading': source('ase-2024-prosthetic-valves', {
    'p-colour-jet-area': 'V20',
    'p-pisa-radius': 'V20',
    'p-vena-contracta-width': 'V20',
    'p-regurgitant-volume': 'V23',
    'p-regurgitant-fraction': 'V23',
    'p-eroa': 'prosthesis',
  }),
  'prosthetic-mitral-valve-ppm/bmi-below-30': source('ase-2024-prosthetic-valves', {
    'p-eoa-index': 'F06',
  }),
  'prosthetic-mitral-valve-ppm/bmi-30-or-more': source('ase-2024-prosthetic-valves', {
    'bmi-30-or-more--eoa-index--1': 'F06',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/pulmonary-stenosis-bioprosthesis': source('ase-2024-prosthetic-valves', {
    'p-pulmonary-peak-velocity': 'S21',
    'p-pulmonary-mean-gradient': 'S21',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/pulmonary-stenosis-homograft': source('ase-2024-prosthetic-valves', {
    'pulmonary-stenosis-homograft--pulmonary-peak-velocity--1': 'S21',
    'pulmonary-stenosis-homograft--pulmonary-mean-gradient--2': 'S21',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/pulmonary-regurgitation': source('ase-2024-prosthetic-valves', {
    'p-pr-jet-width-percent-annulus': 'V19',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/tricuspid-stenosis-bioprosthetic': source('ase-2024-prosthetic-valves', {
    'p-tricuspid-e-velocity': 'S20',
    'p-tricuspid-mean-gradient': 'S20',
    'p-pressure-half-time': 'prosthesis',
    'p-prosthetic-eoa': 'prosthesis',
    'p-prosthetic-tricuspid-vti-ratio': 'F07',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/tricuspid-stenosis-mechanical': source('ase-2024-prosthetic-valves', {
    'tricuspid-stenosis-mechanical--tricuspid-e-velocity--1': 'S20',
    'tricuspid-stenosis-mechanical--tricuspid-mean-gradient--2': 'S20',
    'tricuspid-stenosis-mechanical--pressure-half-time--3': 'prosthesis',
    'tricuspid-stenosis-mechanical--prosthetic-eoa--4': 'prosthesis',
    'tricuspid-stenosis-mechanical--prosthetic-tricuspid-vti-ratio--5': 'F07',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/tricuspid-stenosis-viv-vir': source('ase-2024-prosthetic-valves', {
    'tricuspid-stenosis-viv-vir--tricuspid-mean-gradient--1': 'S20',
  }),
  'prosthetic-tricuspid-and-pulmonary-valves/tr-after-tvr-or-repair': source('ase-2024-prosthetic-valves', {
    'p-vena-contracta-width': 'V21',
    'p-pisa-radius': 'V21',
    'p-eroa': 'prosthesis',
    'p-regurgitant-volume': 'prosthesis',
  }),
  'after-mitral-teer/residual-mr': source('ase-2019-regurgitation-after-percutaneous-interventions', {
    'p-vena-contracta-width': 'V27',
    'p-vena-contracta-area': 'post-repair',
    'p-regurgitant-volume': 'post-repair',
    'p-regurgitant-fraction': 'V27',
    'p-pisa-radius': 'post-repair',
  }),
  'after-tricuspid-teer/residual-tr': source('ase-2019-regurgitation-after-percutaneous-interventions', {
    'p-vena-contracta-width': 'V27',
    'p-pisa-radius': 'post-repair',
    'p-regurgitant-volume': 'V24',
  }),
  'echo-probability-of-ph/abnormal-rvsp': source('ase-2025-right-heart', {
    'p-tr-velocity': 'S04',
    'abnormal-rvsp--tr-velocity--2': 'S04',
  }),
  'echo-probability-of-ph/adjunctive-signs': source('ase-2025-right-heart', {
    'p-rvot-acceleration-time': 'S12',
    'p-pr-end-diastolic-velocity': 'S24',
    'p-ra-area': 'M12',
    'p-rv-lv-ratio': 'R03',
    'p-lv-eccentricity-index': 'M13',
    'p-pa-diameter': 'R06',
    'p-e-over-e-prime-average': 'D06',
  }),
  'echo-probability-of-ph/postcapillary': source('ase-2025-right-heart', {
    'postcapillary--e-over-e-prime-average--1': 'D06',
    'postcapillary--lv-eccentricity-index--2': 'M13',
  }),
  'echo-probability-of-ph/trv-categories': source('esc-ers-2022-pulmonary-hypertension', {
    'trv-categories--tr-velocity--1': 'S04',
  }),
  'echo-probability-of-ph/additional-signs': source('esc-ers-2022-pulmonary-hypertension', {
    'p-rv-lv-basal-ratio': 'M17',
    'additional-signs--lv-eccentricity-index--2': 'M13',
    'additional-signs--rvot-acceleration-time--3': 'S12',
    'p-pr-early-diastolic-velocity': 'S24',
    'additional-signs--pa-diameter--5': 'R06',
    'p-ivc-diameter': 'R07',
    'additional-signs--ra-area--7': 'M12',
  }),
  'rv-pa-coupling/tapse-pasp': source('ase-2025-right-heart', {
    'p-tapse-pasp-ratio': 'R10',
    'tapse-pasp--tapse-pasp-ratio--2': 'R10',
    'tapse-pasp--tapse-pasp-ratio--3': 'R10',
  }),
  'rv-pa-coupling/rv-function-illustrated': source('esc-ers-2022-pulmonary-hypertension', {
    'p-tapse': 'M05',
    'p-tricuspid-annular-s-prime': 'M19',
    'p-rv-fractional-area-change': 'M04',
  }),
  'pa-pressure-and-pvr-estimation/haemodynamic-grading': source('ase-2025-right-heart', {
    'p-tr-velocity': 'S04',
    'p-rvsp': 'R09',
    'p-rap': 'R07',
    'p-rvot-acceleration-time': 'S12',
  }),
  'heart-failure-lvef-categories/hf-strain': source('ase-2025-strain', {
    'p-lvef': 'M10',
    'p-lv-gls': 'S13',
    'hf-strain--lv-gls--3': 'S13',
  }),
  'hcm-diagnostic-wall-thickness/diagnostic-thresholds': source('ase-2022-hcm', {
    'p-max-lv-wall-thickness': 'L05',
    'diagnostic-thresholds--max-lv-wall-thickness--2': 'L05',
  }),
  'hcm-lvot-obstruction/obstruction-thresholds': source('ase-2022-hcm', {
    'p-lvot-peak-gradient': 'S05',
    'p-midventricular-gradient': 'S06',
  }),
  'hcm-lvot-obstruction/esc-lvoto': source('esc-2023-cardiomyopathies', {
    'esc-lvoto--lvot-peak-gradient--1': 'S05',
    'esc-lvoto--lvot-peak-gradient--2': 'S05',
  }),
  'hcm-sudden-death-risk-markers/imaging-risk-markers': source('ase-2022-hcm', {
    'p-max-lv-wall-thickness': 'L05',
    'p-lvef': 'M10',
  }),
  'hcm-sudden-death-risk-markers/esc-markers': source('esc-2023-cardiomyopathies', {
    'esc-markers--max-lv-wall-thickness--1': 'L05',
    'esc-markers--lvef--3': 'M10',
  }),
  'hcm-septal-reduction-therapy/srt-threshold': source('ase-2022-hcm', {
    'p-lvot-peak-gradient': 'S05',
  }),
  'dilated-non-dilated-lv-cardiomyopathy/dcm-definition': source('esc-2023-cardiomyopathies', {
    'p-lvedd': 'M01',
    'dcm-definition--lvedd--2': 'M01',
    'p-lv-edv-index': 'L04',
    'dcm-definition--lv-edv-index--4': 'L04',
    'p-lvef': 'M10',
  }),
  'restrictive-cardiomyopathy-and-amyloidosis/apical-sparing': source('ase-2025-strain', {
    'p-apical-sparing-ratio': 'L08',
  }),
  'hypertensive-heart-disease/lvh-thresholds': source('eacvi-ase-2015-hypertension', {
    'p-lv-mass-index': 'L02',
    'lvh-thresholds--lv-mass-index--2': 'L02',
    'p-lv-mass-height-index': 'L02',
    'lvh-thresholds--lv-mass-height-index--4': 'L02',
  }),
  'athletes-heart-vs-cardiomyopathy/athlete-thresholds': source('ase-2020-young-athletes', {
    'p-max-lv-wall-thickness': 'L05',
    'p-aortic-root-diameter': 'M02',
    'athlete-thresholds--aortic-root-diameter--3': 'M02',
    'p-ascending-aorta-diameter': 'M02',
    'athlete-thresholds--ascending-aorta-diameter--5': 'M02',
    'p-compacted-layer-thickness': 'L06',
  }),
  'left-ventricular-assist-devices/pre-implant': source('ase-2024-lvad-tmcs', {
    'p-lvef': 'M10',
    'p-lvedd': 'M01',
    'p-tricuspid-annulus-diameter': 'M16',
  }),
  'left-ventricular-assist-devices/ar-on-support': source('ase-2024-lvad-tmcs', {
    'p-lvad-outflow-sd-ratio': 'F10',
    'p-lvad-outflow-diastolic-acceleration': 'F10',
  }),
  'left-ventricular-assist-devices/unloading': source('ase-2024-lvad-tmcs', {
    'unloading--lvedd--1': 'M01',
  }),
  'left-ventricular-assist-devices/lvad-recovery': source('ase-2024-lvad-tmcs', {
    'lvad-recovery--lvedd--1': 'M01',
    'p-lvesd': 'M08',
    'lvad-recovery--lvef--3': 'M10',
  }),
  'left-ventricular-assist-devices/tmcs-weaning': source('ase-2024-lvad-tmcs', {
    'p-lvot-vti': 'S02',
    'tmcs-weaning--lvef--2': 'M10',
    'p-mitral-annular-s-prime-lateral': 'D05',
  }),
  'left-ventricular-assist-devices/ecmo-weaning': source('ase-2024-lvad-tmcs', {
    'ecmo-weaning--lvef--1': 'M10',
    'ecmo-weaning--lvot-vti--2': 'S02',
    'ecmo-weaning--mitral-annular-s-prime-lateral--3': 'D05',
    'p-rv-free-wall-strain': 'R13',
    'p-rv-ejection-fraction': 'R16',
  }),
  'pericardial-effusion/size-grading': source('ase-2013-pericardial-disease', {
    'p-pericardial-effusion-size': 'D12',
  }),
  'pericardial-effusion/esc-size': source('esc-2025-myocarditis-pericarditis', {
    'esc-size--pericardial-effusion-size--1': 'D12',
  }),
  'cardiac-tamponade/doppler': source('ase-2013-pericardial-disease', {
    'p-mitral-e-respiratory-variation': 'D09',
  }),
  'constriction-vs-restriction/constriction-findings': source('ase-2013-pericardial-disease', {
    'p-mitral-e-respiratory-variation': 'D09',
    'p-tricuspid-e-respiratory-variation': 'D10',
    'p-mitral-annular-e-prime': 'D14',
    'p-flow-propagation-velocity': 'D01',
  }),
  'atrial-septal-defect/rims': source('ase-2015-asd-pfo', {
    'p-atrial-septal-rim': 'C10',
    'rims--atrial-septal-rim--2': 'C10',
  }),
  'atrial-septal-defect/small-asd': source('ase-2015-asd-pfo', {
    'p-asd-diameter': 'C10',
    'small-asd--asd-diameter--2': 'C10',
  }),
  'repaired-tetralogy-of-fallot/rvot-obstruction': source('ase-2014-repaired-tetralogy', {
    'p-pulmonary-peak-velocity': 'repaired-tof',
    'rvot-obstruction--pulmonary-peak-velocity--2': 'repaired-tof',
    'p-pulmonary-peak-gradient': 'repaired-tof',
    'rvot-obstruction--pulmonary-peak-gradient--4': 'repaired-tof',
  }),
  'repaired-tetralogy-of-fallot/severe-pr': source('ase-2014-repaired-tetralogy', {
    'p-pr-jet-width-percent-annulus': 'repaired-tof',
    'severe-pr--pr-jet-width-percent-annulus--2': 'repaired-tof',
    'p-pr-jet-width-to-annulus': 'repaired-tof',
    'severe-pr--pr-jet-width-to-annulus--4': 'repaired-tof',
    'p-pr-index': 'repaired-tof',
    'severe-pr--pr-index--6': 'repaired-tof',
    'p-pressure-half-time': 'repaired-tof',
    'severe-pr--pressure-half-time--8': 'repaired-tof',
  }),
  'transposition/after-arterial-switch': source('ase-2016-transposition', {
    'p-branch-pa-peak-velocity': 'C06',
    'after-arterial-switch--branch-pa-peak-velocity--2': 'C06',
  }),
  'ischaemia-and-viability-criteria/wall-motion-scoring': source('ase-2020-stress-echo-ischaemic', {
    'p-segmental-systolic-thickening': 'X01',
  }),
  'ischaemia-and-viability-criteria/scar': source('ase-2020-stress-echo-ischaemic', {
    'p-diastolic-wall-thickness': 'X01',
  }),
  'ischaemia-and-viability-criteria/adequacy': source('ase-2020-stress-echo-ischaemic', {
    'p-target-heart-rate': 'protocol',
    'p-predicted-workload': 'protocol',
  }),
  'ischaemia-and-viability-criteria/risk-stratification': source('ase-2020-stress-echo-ischaemic', {
    'p-peak-wmsi': 'X01',
    'risk-stratification--peak-wmsi--2': 'X01',
    'risk-stratification--peak-wmsi--3': 'X01',
    'p-peak-rv-wmsi': 'X02',
  }),
  'ischaemia-and-viability-criteria/viability': source('ase-2020-stress-echo-ischaemic', {
    'p-segments-with-contractile-reserve': 'X01',
  }),
  'low-flow-as-dobutamine-stress/flow-reserve': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-stroke-volume-increase-with-stress': 'X06',
  }),
  'low-flow-as-dobutamine-stress/true-vs-pseudo-severe': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-aortic-mean-gradient': 'stress',
    'p-av-peak-velocity': 'stress',
    'p-aortic-valve-area': 'X06',
    'true-vs-pseudo-severe--aortic-mean-gradient--4': 'stress',
    'true-vs-pseudo-severe--aortic-valve-area--5': 'X06',
  }),
  'exercise-echo-in-valvular-disease/valvular-cut-offs': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-eroa-increase-with-exercise': 'V04',
    'p-lvef-change-with-stress': 'X04',
    'p-gls-change-with-exercise': 'X04',
    'p-tapse': 'stress',
    'p-spap': 'stress',
    'p-mitral-mean-gradient': 'X05',
    'valvular-cut-offs--mitral-mean-gradient--7': 'stress',
    'p-aortic-mean-gradient-increase': 'X05',
    'valvular-cut-offs--mitral-mean-gradient--9': 'stress',
    'p-aortic-mean-gradient': 'stress',
    'p-mitral-mean-gradient-increase': 'X05',
  }),
  'diastolic-stress-test/normal-test': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-e-over-e-prime-septal': 'stress',
    'p-tr-velocity': 'X07',
  }),
  'diastolic-stress-test/abnormal-test': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-e-over-e-prime-average': 'X07',
    'p-e-prime-septal': 'stress',
    'abnormal-test--tr-velocity--3': 'X07',
  }),
  'diastolic-stress-test/spap-limits': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-spap': 'stress',
    'spap-limits--spap--2': 'stress',
  }),
  'diastolic-stress-test/adverse-outcome': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'adverse-outcome--e-over-e-prime-septal--1': 'stress',
    'adverse-outcome--spap--2': 'stress',
  }),
  'stress-echo-in-cardiomyopathies-and-heart-failure/cut-offs': source('eacvi-ase-2017-stress-echo-non-ischaemic', {
    'p-lvot-peak-gradient': 'stress',
    'p-wmsi-change-with-stress': 'X01',
    'p-lvef-change-with-stress': 'X04',
    'p-b-lines': 'missing',
    'p-coronary-flow-reserve': 'X08',
  }),
  'normal-aortic-dimensions/aortic-root-by-age': source('ase-eacvi-2015-thoracic-aorta', {
    'p-aortic-root-diameter': 'M02',
  }),
  'acute-aortic-syndromes/imh': source('ase-eacvi-2015-thoracic-aorta', {
    'p-aortic-wall-thickness': 'R19',
  }),
  'baseline-and-surveillance-echo-parameters/children-la-volume': source('ase-2023-paediatric-cancer-surveillance', {
    'p-la-volume-index': 'age',
  }),
  'ctrcd-definitions/strain-surveillance': source('ase-2025-strain', {
    'p-gls-relative-decline': 'L09',
  }),
  'ctrcd-definitions/children-lv-function': source('ase-2023-paediatric-cancer-surveillance', {
    'p-lvef': 'age',
    'p-lv-gls': 'P16',
  }),
  'ctrcd-definitions/ctrcd-2014': source('ase-eacvi-2014-cancer-therapy', {
    'p-lvef-decrease-from-baseline': 'L04',
    'ctrcd-2014--lvef--2': 'M10',
    'ctrcd-2014--gls-relative-decline--3': 'L09',
    'ctrcd-2014--gls-relative-decline--4': 'L09',
  }),
  'la-laa-thrombus/laa-velocity': source('eacvi-2021-embolic-sources', {
    'p-laa-emptying-velocity': 'missing',
  }),
  'cardiac-masses/vegetation-embolic-risk': source('eacvi-2021-embolic-sources', {
    'p-vegetation-length': 'L10',
    'vegetation-embolic-risk--vegetation-length--2': 'L10',
    'vegetation-embolic-risk--vegetation-length--3': 'L10',
  }),
  'aortic-atheroma-grading/atheroma-severity': source('ase-eacvi-2015-thoracic-aorta', {
    'p-aortic-plaque-thickness': 'R18',
  }),
  'aortic-atheroma-grading/eacvi-2021-grading': source('eacvi-2021-embolic-sources', {
    'eacvi-2021-grading--aortic-plaque-thickness--1': 'R18',
  }),
  'paediatric-quantification-methods/z-score-limits': source('ase-2024-paediatric-tte', {
    'p-measurement-z-score': 'P01',
  }),
  'paediatric-cardiomyopathies/hcm-children': source('ase-2022-hcm', {
    'p-lv-wall-thickness-z-score': 'P03',
  }),
  'neonatal-targeted-echocardiography/normal-values': source('ase-2024-targeted-neonatal-echo', {
    'p-lvef': 'age',
    'p-lv-fractional-shortening': 'C02',
    'p-la-to-aorta-ratio': 'C04',
    'p-rv-fac-fraction': 'C02',
    'p-lv-systolic-eccentricity-index': 'C02',
    'p-rvet-to-paat-ratio': 'C01',
    'p-paat-to-rvet-ratio': 'C01',
    'p-branch-pa-diastolic-velocity': 'C05',
  }),
  'neonatal-targeted-echocardiography/pulmonary-hemodynamics': source('ase-2024-targeted-neonatal-echo', {
    'p-pda-right-to-left-flow': 'duct',
    'p-pulmonary-vein-velocity': 'C08',
  }),
};
