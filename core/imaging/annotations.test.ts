import { describe, it, expect } from 'vitest';
import {
  validateRegion,
  pointInsideFrame,
  pointInPolygon,
  regionHit,
  quizTargets,
  reviewedRegions,
  structureViews,
  type RegionRecord,
} from './annotations';
import type { ImagingFrame } from './views';
import { indexReview, digestRecord, acceptDecision, type ReviewNode } from './review';
const frame: ImagingFrame = {
  id: '01A',
  view: '01',
  title: 'Synthetic only',
  state: 'test',
  variant: '',
  collection: '',
  baseFrame: '01A',
  sourceSha256: 'test',
  renderSha256: 'v4',
  asset: 'test.svg',
  viewBox: [-20, -10, 100, 100],
  anatomyReview: { status: 'approved', date: '2026-12-24', revision: 'v4' },
  annotationReview: 'unreviewed',
};
const p = (x: number, y: number) => ({ x, y });
const region: RegionRecord = {
  id: 'r',
  structure: 'synthetic',
  frame: '01A',
  renderSha256: 'v4',
  visibility: 'visible',
  polygon: [p(0, 0), p(30, 0), p(30, 30), p(0, 30)],
  anchor: p(15, 15),
  leader: p(30, 30),
  priority: 1,
  level: 'essential',
  tolerance: 0,
  confidence: 'high',
  quizEligible: true,
  reviewNode: 'label:r',
};
const ids = new Set(['synthetic']);
describe('exact synthetic region eligibility and ambiguity', () => {
  it('validates frame, structure, geometry and absent state', () => {
    validateRegion(region, frame, ids);
    expect(pointInsideFrame(frame, p(-20, -10))).toBe(true);
    expect(pointInsideFrame(frame, p(81, 0))).toBe(false);
    for (const wrong of [
      { ...region, frame: '01B' },
      { ...region, renderSha256: 'v5' },
      { ...region, structure: 'unknown' },
      { ...region, polygon: [] },
      { ...region, leader: p(-100, 0) },
      { ...region, visibility: 'partial' },
      { ...region, tolerance: -1 },
      { ...region, visibility: 'absent' },
    ])
      expect(() => {
        validateRegion(wrong as RegionRecord, frame, ids);
      }).toThrow();
    validateRegion(
      {
        ...region,
        visibility: 'absent',
        polygon: [],
        anchor: undefined,
        leader: undefined,
        quizEligible: false,
      } as unknown as RegionRecord,
      frame,
      ids,
    );
  });
  it('withholds unreviewed labels and returns only independent exact targets', () => {
    const nodes: ReviewNode[] = [{ id: 'label:r', kind: 'label', payload: region, dependencies: [], status: 'draft' }];
    const map = indexReview(nodes);
    expect(reviewedRegions(frame, [region], ids, map)).toEqual([]);
    const reviewed = indexReview([
      acceptDecision(
        {
          id: 'label:r',
          digest: digestRecord('label:r', map),
          status: 'reviewed',
          reviewer: 'SME',
          date: '2026-12-25',
        },
        map,
      ),
    ]);
    const valid = reviewedRegions(frame, [region], ids, reviewed);
    expect(valid).toEqual([region]);
    expect(quizTargets(valid)).toEqual([region]);
    expect(quizTargets([{ ...region, visibility: 'partial', quizEligible: false }])).toEqual([]);
    expect(structureViews([region, region]).get('synthetic')).toEqual(['01A']);
  });
  it('treats overlap as ambiguous, never penalises the learner', () => {
    expect(pointInPolygon(p(0, 0), region.polygon)).toBe(true);
    expect(pointInPolygon(p(10, 10), region.polygon)).toBe(true);
    expect(pointInPolygon(p(40, 40), region.polygon)).toBe(false);
    expect(regionHit(p(40, 40), [region]).status).toBe('none');
    expect(regionHit(p(10, 10), [region]).status).toBe('single');
    expect(regionHit(p(10, 10), [region, { ...region, id: 'other' }]).status).toBe('ambiguous');
  });
});
