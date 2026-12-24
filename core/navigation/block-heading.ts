/** Section heading of a content block: its title, or a readable default per block type (TS-04.2.3). */
import type { LoadedBlock } from '../content/types';

const DEFAULTS: Readonly<Record<LoadedBlock['type'], string>> = {
  'grading-table': 'Grading',
  'normal-range-table': 'Normal values',
  'threshold-list': 'Thresholds',
  'criteria-checklist': 'Criteria',
  note: 'Note',
  'reference-note': 'Reference context',
  'reference-table': 'Reference data',
  'algorithm-reference': 'Algorithm',
  'parameter-glossary': 'Parameters and abbreviations',
  'prosthetic-catalogue': 'Prosthetic valves by model and size',
};

export const blockHeading = (block: LoadedBlock): string => block.title ?? DEFAULTS[block.type];
