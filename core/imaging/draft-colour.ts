import { compareText } from '../compare-text';
/** Original uncalibrated adult native-MR teaching schematic; not general-purpose colour Doppler data. */
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import { drawing, type Point } from './geometry';
export interface DraftColour {
  id: 'native-mr-pisa-convergence';
  method: 'pisa-radius-adult';
  lesion: 'native-MR';
  phase: 'systole';
  display: 'apical-jet-away';
  calibration: 'none';
  evidenceField: 'radius-convention';
  status: 'draft';
  orifice: Point;
  radius: number;
  outerRadius: number;
}
export const COLOUR_BOUNDS = [0, 0, 500, 330] as const;
export function convergenceShell(orifice: Point, radius: number): Point[] {
  return Array.from({ length: 41 }, (_, i) => {
    const angle = (Math.PI * i) / 40;
    return { x: orifice.x + radius * Math.cos(angle), y: orifice.y - radius * Math.sin(angle) };
  });
}
export function colourRadiusDrawing(record: DraftColour) {
  return drawing(
    {
      kind: 'pisa',
      start: record.orifice,
      end: { x: record.orifice.x, y: record.orifice.y - record.radius },
      shell: convergenceShell(record.orifice, record.radius),
    },
    COLOUR_BOUNDS,
  );
}
export function validateDraftColour(value: unknown, methods: readonly ImagingMethodV2[]): DraftColour[] {
  if (!Array.isArray(value) || value.length > 1) throw new Error('Invalid original colour figure list');
  for (const entry of value as unknown[]) {
    if (!entry || typeof entry !== 'object') throw new Error('Invalid colour figure');
    const raw = entry as Partial<DraftColour>;
    const m = methods.find((m) => m.id === raw.method);
    if (
      Object.keys(entry).sort(compareText).join(',') !==
        'calibration,display,evidenceField,id,lesion,method,orifice,outerRadius,phase,radius,status' ||
      raw.id !== 'native-mr-pisa-convergence' ||
      raw.method !== 'pisa-radius-adult' ||
      raw.lesion !== 'native-MR' ||
      raw.phase !== 'systole' ||
      raw.display !== 'apical-jet-away' ||
      raw.calibration !== 'none' ||
      raw.evidenceField !== 'radius-convention' ||
      raw.status !== 'draft' ||
      m?.population !== 'adult' ||
      m.technique !== 'colour' ||
      !m.facts.some(
        (f) =>
          f.field === raw.evidenceField &&
          f.evidence.some((e) => e.source === 'ase-2017-native-regurgitation' && e.state === 'candidate'),
      ) ||
      !raw.orifice ||
      !Number.isFinite(raw.orifice.x) ||
      !Number.isFinite(raw.orifice.y) ||
      typeof raw.radius !== 'number' ||
      typeof raw.outerRadius !== 'number' ||
      !Number.isFinite(raw.radius) ||
      !Number.isFinite(raw.outerRadius) ||
      raw.radius < 25 ||
      raw.outerRadius <= raw.radius + 12 ||
      raw.orifice.x - raw.outerRadius < 20 ||
      raw.orifice.x + raw.outerRadius > 480 ||
      raw.orifice.y - raw.outerRadius < 45 ||
      raw.orifice.x < 200 ||
      raw.orifice.x > 300 ||
      raw.orifice.y < 155 ||
      raw.orifice.y > 205
    )
      throw new Error('Unscoped, unverified or invalid MR colour diagram');
    colourRadiusDrawing(raw as DraftColour);
  }
  return value as DraftColour[];
}
