import { expect, it } from 'vitest';
import { createRegionProposal, type RegionProposal } from './region-proposal';
const bounds = [-10, -20, 100, 100] as const;
const draft: Omit<RegionProposal, 'schemaVersion' | 'status' | 'quizEligible'> = {
  frame: '01A',
  renderSha256: 'a'.repeat(64),
  structure: 'synthetic',
  term: 'Synthetic anatomy',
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
  tolerance: 1,
  confidence: 'uncertain',
};
it('exports exact geometry as an unreviewed proposal and cannot approve a quiz', () => {
  const record = createRegionProposal(draft, bounds);
  expect(record).toMatchObject({ schemaVersion: 2, status: 'unreviewed', quizEligible: false });
  expect(() =>
    createRegionProposal(
      {
        ...draft,
        polygon: [
          { x: 0, y: 0 },
          { x: 10, y: 0 },
          { x: 20, y: 0 },
        ],
      },
      bounds,
    ),
  ).toThrow();
  expect(() => createRegionProposal({ ...draft, anchor: { x: 500, y: 0 } }, bounds)).toThrow();
  expect(() => createRegionProposal({ ...draft, visibility: 'absent' }, bounds)).toThrow();
  const absent = createRegionProposal(
    {
      frame: draft.frame,
      renderSha256: draft.renderSha256,
      structure: draft.structure,
      term: draft.term,
      level: draft.level,
      priority: draft.priority,
      confidence: draft.confidence,
      visibility: 'absent',
      polygon: [],
      tolerance: 0,
    },
    bounds,
  );
  expect(absent.polygon).toEqual([]);
});
