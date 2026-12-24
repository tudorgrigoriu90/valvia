/** Exact candidate routes for the three existing digest-bound pilot methods; not overlay approvals. */
export const legacyViewBindings = [
  {
    method: 'lvedd-2d-plax-adult',
    title: 'LV end-diastolic diameter',
    occurrence: 'lv-dimensions-and-volumes/normal-values-2d/p-lvedd',
    groups: [['01B', '01A']],
  },
  {
    method: 'lavi-biplane-adult',
    title: 'LAVI (both focused views required)',
    occurrence: 'left-atrium/la-volume-grading/p-la-volume-index',
    groups: [['15B'], ['16B']],
  },
  {
    method: 'tapse-mmode-adult',
    title: 'TAPSE (separate M-mode trace required)',
    occurrence: 'rv-systolic-function/ase-2025-grading/ase-2025-grading--tapse--1',
    groups: [['13A']],
  },
] as const;
export const candidateMethodsForView = (id: string) =>
  legacyViewBindings.filter((binding) => binding.groups.some((group) => group.some((frame) => frame.startsWith(id))));
export const candidateFramesForMethod = (id: string) =>
  legacyViewBindings.find((binding) => binding.method === id)?.groups ?? [];
export function validOrigin(method: string, frame: string): boolean {
  return candidateFramesForMethod(method).some((group) => group.some((code) => code === frame));
}
