/** Anatomical regions are exact frame/revision claims. No regions are inferred from frame titles. */
import type { ImagingFrame } from './views';
import type { Point } from './geometry';
import type { ReviewNode } from './review';
import { isReviewed } from './review';
export interface StructureRecord {
  id: string;
  term: string;
  abbreviation?: string;
  synonyms: string[];
  parent?: string;
  side?: 'left' | 'right' | 'midline' | 'bilateral';
}
export interface RegionRecord {
  id: string;
  structure: string;
  frame: string;
  renderSha256: string;
  visibility: 'visible' | 'partial' | 'absent';
  polygon: Point[];
  anchor?: Point;
  leader?: Point;
  priority: number;
  level: 'essential' | 'detail';
  tolerance: number;
  confidence: 'high' | 'uncertain';
  quizEligible: boolean;
  reviewNode: string;
}
export function pointInsideFrame(frame: ImagingFrame, p: Point): boolean {
  const [x, y, w, h] = frame.viewBox;
  return Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= x && p.y >= y && p.x <= x + w && p.y <= y + h;
}
export function validateRegion(region: RegionRecord, frame: ImagingFrame, structures: ReadonlySet<string>): void {
  if (region.frame !== frame.id || region.renderSha256 !== frame.renderSha256 || !structures.has(region.structure))
    throw new Error('Wrong structure, frame, or drawing revision');
  if (!Number.isFinite(region.priority) || !Number.isFinite(region.tolerance) || region.tolerance < 0)
    throw new Error('Invalid region priority or tolerance');
  if (region.visibility === 'absent') {
    if (region.polygon.length || region.anchor || region.leader || region.quizEligible)
      throw new Error('Absent structure cannot have a hit region');
    return;
  }
  if (
    region.polygon.length < 3 ||
    region.polygon.some((p) => !pointInsideFrame(frame, p)) ||
    !region.anchor ||
    !pointInsideFrame(frame, region.anchor) ||
    !region.leader ||
    !pointInsideFrame(frame, region.leader)
  )
    throw new Error('Incomplete or out-of-frame region geometry');
  if (region.quizEligible && (region.visibility !== 'visible' || region.confidence !== 'high'))
    throw new Error('Partial or uncertain structure cannot be a scored quiz target');
}
function onSegment(p: Point, a: Point, b: Point) {
  const cross = (p.y - a.y) * (b.x - a.x) - (p.x - a.x) * (b.y - a.y);
  return (
    Math.abs(cross) < 1e-8 &&
    p.x >= Math.min(a.x, b.x) &&
    p.x <= Math.max(a.x, b.x) &&
    p.y >= Math.min(a.y, b.y) &&
    p.y <= Math.max(a.y, b.y)
  );
}
export function pointInPolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    if (onSegment(p, a, b)) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
export function reviewedRegions(
  frame: ImagingFrame,
  regions: readonly RegionRecord[],
  structures: ReadonlySet<string>,
  graph: ReadonlyMap<string, ReviewNode>,
): RegionRecord[] {
  return regions
    .filter((r) => r.frame === frame.id)
    .filter((r) => {
      validateRegion(r, frame, structures);
      return r.visibility !== 'absent' && isReviewed(r.reviewNode, graph);
    });
}
export function regionHit(
  p: Point,
  regions: readonly RegionRecord[],
): { status: 'none' | 'single' | 'ambiguous'; hits: RegionRecord[] } {
  const hits = regions.filter((r) => r.visibility !== 'absent' && pointInPolygon(p, r.polygon));
  return { status: hits.length === 0 ? 'none' : hits.length === 1 ? 'single' : 'ambiguous', hits };
}
export function quizTargets(regions: readonly RegionRecord[]) {
  return regions.filter((r) => r.quizEligible && r.visibility === 'visible' && r.confidence === 'high');
}
export function structureViews(regions: readonly RegionRecord[]): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const r of regions) {
    if (r.visibility === 'absent') continue;
    const values = result.get(r.structure) ?? [];
    if (!values.includes(r.frame)) values.push(r.frame);
    result.set(r.structure, values);
  }
  return result;
}
