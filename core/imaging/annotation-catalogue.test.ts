import { describe, it, expect } from 'vitest';
import { buildAnnotationCatalogue, emptyCatalogue, type AnnotationInput } from './annotation-catalogue';
import type { ImagingManifest } from './views';
import type { RegionRecord, StructureRecord } from './annotations';
import { indexReview, digestRecord, acceptDecision, type ReviewNode } from './review';
const frame = {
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
  viewBox: [-20, -10, 100, 100] as const,
  anatomyReview: { status: 'approved' as const, date: '2026-12-24', revision: 'v4' as const },
  annotationReview: 'unreviewed' as const,
};
const manifest: ImagingManifest = {
  schemaVersion: 1,
  views: [{ id: '01', title: 'synthetic', window: 'test', frames: [frame] }],
  counts: { views: 1, frames: 1, drawings: 1 },
  clinicalReview: 'Anatomy only',
};
const structure: StructureRecord = { id: 'synthetic', term: 'Synthetic anatomy', synonyms: ['synthetic'] };
const region: RegionRecord = {
  id: 'r',
  structure: 'synthetic',
  frame: '01A',
  renderSha256: 'v4',
  visibility: 'visible',
  polygon: [
    { x: 0, y: 0 },
    { x: 30, y: 0 },
    { x: 30, y: 30 },
  ],
  anchor: { x: 15, y: 15 },
  leader: { x: 30, y: 30 },
  priority: 1,
  level: 'essential',
  tolerance: 0,
  confidence: 'high',
  quizEligible: true,
  reviewNode: 'label:r',
};
const quiz = {
  id: 'q',
  frame: '01A',
  region: 'r',
  question: 'Synthetic question',
  answer: 'Synthetic anatomy',
  distractors: ['Different synthetic answer'],
  explanation: 'Synthetic explanation',
  reviewNode: 'quiz:q',
};
const nodes: ReviewNode[] = [
  { id: 'frame:01A', kind: 'frame', payload: frame, dependencies: [], status: 'draft' },
  { id: 'structure:synthetic', kind: 'structure', payload: structure, dependencies: [], status: 'draft' },
  {
    id: 'label:r',
    kind: 'label',
    payload: region,
    dependencies: ['frame:01A', 'structure:synthetic'],
    status: 'draft',
  },
  { id: 'quiz:q', kind: 'quiz', payload: quiz, dependencies: ['label:r'], status: 'draft' },
];
const input: AnnotationInput = { structures: [structure], regions: [region], quizzes: [quiz], reviewNodes: nodes };
describe('reviewed annotation catalogue', () => {
  it('withholds all unreviewed content independent of anatomy approval', () => {
    expect(buildAnnotationCatalogue(input, manifest)).toEqual(emptyCatalogue());
  });
  it('accepts only exact digest-bound structure, geometry and independent quiz', () => {
    const map = indexReview(nodes);
    const reviewed = nodes.map((n) =>
      acceptDecision(
        { id: n.id, digest: digestRecord(n.id, map), status: 'reviewed', reviewer: 'SME', date: '2026-12-25' },
        map,
      ),
    );
    expect(buildAnnotationCatalogue({ ...input, reviewNodes: reviewed }, manifest)).toEqual({
      structures: [structure],
      regions: [region],
      quizzes: [quiz],
    });
    expect(
      buildAnnotationCatalogue({ ...input, reviewNodes: reviewed, regions: [{ ...region, priority: 2 }] }, manifest)
        .regions,
    ).toEqual([]);
    expect(
      buildAnnotationCatalogue(
        { ...input, reviewNodes: reviewed.map((n) => (n.id === 'label:r' ? { ...n, status: 'retired' } : n)) },
        manifest,
      ).quizzes,
    ).toEqual([]);
  });
  it('rejects duplicate or unknown regions, parents and ambiguous practice answers', () => {
    expect(() => buildAnnotationCatalogue({ ...input, structures: [structure, structure] }, manifest)).toThrow();
    expect(() =>
      buildAnnotationCatalogue({ ...input, structures: [{ ...structure, parent: 'unknown' }] }, manifest),
    ).toThrow();
    expect(() => buildAnnotationCatalogue({ ...input, regions: [region, region] }, manifest)).toThrow();
    expect(() =>
      buildAnnotationCatalogue({ ...input, quizzes: [{ ...quiz, distractors: [quiz.answer] }] }, manifest),
    ).toThrow();
  });
});
