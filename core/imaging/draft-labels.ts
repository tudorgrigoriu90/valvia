import { compareText } from '../compare-text';
/** Editable teaching callouts; never reviewed hit regions or scored quiz answers. */
import type { ImagingManifest, ImagingFrame } from './views';
import { acquisitionSourceKey, type AcquisitionNote } from './acquisition';
import type { Point } from './geometry';
export interface DraftLabel {
  frame: string;
  renderSha256: string;
  structure: string;
  term: string;
  abbreviation: string;
  anchor: Point;
  position: Point;
  sourceKey: string;
  sourceLocator: string;
  status: 'draft';
}
export function labelDimensions(frame: Pick<ImagingFrame, 'viewBox'>, abbreviation: string) {
  const unit = Math.min(frame.viewBox[2], frame.viewBox[3]) / 100;
  return { width: unit * (3 + abbreviation.length * 2.7), height: unit * 5.5, font: unit * 3.7, unit };
}
export function validateDraftLabels(
  raw: unknown,
  manifest: ImagingManifest,
  notes: readonly AcquisitionNote[],
): DraftLabel[] {
  if (!Array.isArray(raw)) throw new Error('Invalid candidate labels');
  const frames = new Map(manifest.views.flatMap((v) => v.frames.map((f) => [f.id, f] as const)));
  const seen = new Set<string>();
  const identities = new Map<string, string>();
  const abbreviations = new Set<string>();
  const boxes = new Map<string, { x: number; y: number; w: number; h: number }[]>();
  const keys = 'abbreviation,anchor,frame,position,renderSha256,sourceKey,sourceLocator,status,structure,term';
  for (const value of raw as unknown[]) {
    if (!value || typeof value !== 'object' || Object.keys(value).sort(compareText).join(',') !== keys)
      throw new Error('Invalid candidate label');
    const l = value as Partial<DraftLabel>;
    const frame = frames.get(l.frame ?? '');
    const note = notes.find(
      (n) => n.view === frame?.view && acquisitionSourceKey(n) === l.sourceKey && n.locator === l.sourceLocator,
    );
    if (
      !frame ||
      frame.renderSha256 !== l.renderSha256 ||
      !note ||
      l.status !== 'draft' ||
      !l.structure ||
      !/^[a-z0-9-]+$/.test(l.structure) ||
      !l.term?.trim() ||
      !l.abbreviation ||
      !/^[A-Za-z0-9]{1,6}$/.test(l.abbreviation) ||
      !l.anchor ||
      !l.position
    )
      throw new Error('Invalid or stale draft label');
    const id = frame.id + ':' + l.structure;
    const identity = l.term + ':' + l.abbreviation;
    if (seen.has(id) || (identities.has(l.structure) && identities.get(l.structure) !== identity))
      throw new Error('Duplicate or contradictory label identity');
    const abbreviationKey = frame.id + ':' + l.abbreviation;
    if (abbreviations.has(abbreviationKey)) throw new Error('Ambiguous label abbreviation on frame');
    abbreviations.add(abbreviationKey);
    seen.add(id);
    identities.set(l.structure, identity);
    const [x, y, w, h] = frame.viewBox;
    const inside = (p: Point, marginX = 0, marginY = 0) =>
      Number.isFinite(p.x) &&
      Number.isFinite(p.y) &&
      p.x >= x + marginX &&
      p.x <= x + w - marginX &&
      p.y >= y + marginY &&
      p.y <= y + h - marginY;
    const dim = labelDimensions(frame, l.abbreviation);
    if (!inside(l.anchor) || !inside(l.position, dim.width / 2, dim.height / 2))
      throw new Error('Candidate callout is outside exact frame');
    const box = { x: l.position.x, y: l.position.y, w: dim.width, h: dim.height };
    const prior = boxes.get(frame.id) ?? [];
    if (prior.some((p) => Math.abs(p.x - box.x) < (p.w + box.w) / 2 && Math.abs(p.y - box.y) < (p.h + box.h) / 2))
      throw new Error('Overlapping candidate callouts on ' + frame.id);
    boxes.set(frame.id, [...prior, box]);
  }
  return raw as DraftLabel[];
}
