/** Original conceptual acquisition illustrations. They cannot establish exact landmark placement on approved anatomy. */
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import { drawing, type Point } from './geometry';
export const ACQUISITION_BOUNDS = [0, 0, 500, 260] as const;
export type DraftAcquisitionSchematic =
  | {
      id: 'lvot-pw-preacceleration';
      method: 'lvot-vti-adult';
      kind: 'lvot';
      evidenceField: 'quality-modal';
      status: 'draft';
      calibration: 'none';
      focus: Point;
      wrongFocus: Point;
    }
  | {
      id: 'pv-pw-identified-vein';
      method: 'pulmonary-venous-flow-adult';
      kind: 'pv';
      evidenceField: 'sample-depth';
      status: 'draft';
      calibration: 'none';
      focus: Point;
    };
export function acquisitionSchematicDrawing(s: DraftAcquisitionSchematic, wrong = false) {
  if (wrong && s.kind !== 'lvot') throw new Error('No wrong-placement comparison for this schematic');
  const focus = wrong && s.kind === 'lvot' ? s.wrongFocus : s.focus;
  return drawing(
    { kind: 'pw', start: { x: 50, y: 135 }, end: { x: 455, y: 135 }, focus, gate: 14, bar: 22 },
    ACQUISITION_BOUNDS,
  );
}
const exactLiteral = (actual: unknown, expected: unknown) => actual === expected;
export function validateAcquisitionSchematics(
  raw: unknown,
  methods: readonly ImagingMethodV2[],
): DraftAcquisitionSchematic[] {
  if (!Array.isArray(raw) || raw.length > 2) throw new Error('Invalid original acquisition diagrams');
  const seen = new Set<string>();
  for (const entry of raw as unknown[]) {
    if (!entry || typeof entry !== 'object') throw new Error('Invalid diagram');
    const s = entry as Partial<DraftAcquisitionSchematic>;
    const m = methods.find((m) => m.id === s.method);
    if (
      !s.id ||
      seen.has(s.id) ||
      s.status !== 'draft' ||
      s.calibration !== 'none' ||
      m?.population !== 'adult' ||
      m.technique !== 'PW' ||
      !m.facts.some(
        (f) =>
          f.field === s.evidenceField &&
          f.evidence.some(
            (e) =>
              e.state === 'candidate' &&
              e.source === (s.kind === 'lvot' ? 'eacvi-ase-2017-aortic-stenosis' : 'ase-2025-diastolic-function'),
          ),
      ) ||
      !s.focus ||
      !Number.isFinite(s.focus.x) ||
      s.focus.y !== 135
    )
      throw new Error('Unscoped or unsourced original acquisition diagram');
    if (s.kind === 'lvot') {
      if (
        !exactLiteral(s.id, 'lvot-pw-preacceleration') ||
        s.method !== 'lvot-vti-adult' ||
        s.evidenceField !== 'quality-modal' ||
        s.focus.x < 180 ||
        s.focus.x > 280 ||
        s.wrongFocus?.y !== 135 ||
        !Number.isFinite(s.wrongFocus.x) ||
        s.wrongFocus.x < 325 ||
        s.wrongFocus.x > 362
      )
        throw new Error('LVOT gate must distinguish upstream and acceleration zones');
      acquisitionSchematicDrawing(s as DraftAcquisitionSchematic, true);
    } else if (s.kind === 'pv') {
      if (
        !exactLiteral(s.id, 'pv-pw-identified-vein') ||
        s.method !== 'pulmonary-venous-flow-adult' ||
        s.evidenceField !== 'sample-depth' ||
        s.focus.x < 225 ||
        s.focus.x > 310
      )
        throw new Error('PV gate must be inside the conceptual vein, not the atrial chamber');
    } else throw new Error('Unknown schematic type');
    acquisitionSchematicDrawing(s as DraftAcquisitionSchematic);
    seen.add(s.id);
  }
  return raw as DraftAcquisitionSchematic[];
}
