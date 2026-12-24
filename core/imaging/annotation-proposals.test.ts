import { expect, it } from 'vitest';
import { annotationDraft } from './annotation-proposals';
import { buildAnnotationCatalogue, emptyCatalogue } from './annotation-catalogue';
import { createRegionProposal } from './region-proposal';
import type { ImagingManifest } from './views';
const frame = {
  id: '01A',
  view: '01',
  title: 'Synthetic only',
  state: 'test',
  variant: '',
  collection: '',
  baseFrame: '01A',
  sourceSha256: 'test',
  renderSha256: 'a'.repeat(64),
  asset: 'test.svg',
  viewBox: [0, 0, 100, 100] as const,
  anatomyReview: { status: 'approved' as const, date: '2026-12-24', revision: 'v4' as const },
  annotationReview: 'unreviewed' as const,
};
const manifest: ImagingManifest = {
  schemaVersion: 1,
  views: [{ id: '01', title: 'test', window: 'test', frames: [frame] }],
  counts: { views: 1, frames: 1, drawings: 1 },
  clinicalReview: 'Anatomy only',
};
const proposal = createRegionProposal(
  {
    frame: '01A',
    renderSha256: frame.renderSha256,
    structure: 'synthetic',
    term: 'Synthetic region',
    visibility: 'visible',
    polygon: [
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20 },
    ],
    anchor: { x: 10, y: 10 },
    leader: { x: 20, y: 20 },
    level: 'essential',
    priority: 0,
    tolerance: 0,
    confidence: 'uncertain',
  },
  frame.viewBox,
);
it('materializes a private draft without transferring anatomy approval or inventing answers', () => {
  const draft = annotationDraft(proposal, manifest);
  expect(draft.regions).toHaveLength(1);
  expect(draft.reviewNodes.every((n) => n.status === 'draft')).toBe(true);
  expect(buildAnnotationCatalogue(draft, manifest)).toEqual(emptyCatalogue());
  for (const wrong of [
    { ...proposal, renderSha256: 'b'.repeat(64) },
    { ...proposal, status: 'reviewed' },
    { ...proposal, quizEligible: true },
    { ...proposal, polygon: [{ x: 0, y: 'bad' }] },
    { ...proposal, extra: 1 },
    [proposal, proposal],
  ])
    expect(() => annotationDraft(wrong, manifest)).toThrow();
});
