import { describe, it, expect } from 'vitest';
import { draftDirectionDigest, validateDraftReviewExport } from './draft-review';
import type { DraftInteractionCard, InteractionDraft } from './manuscript';
const card: DraftInteractionCard = {
  id: 'VI01',
  key: 'AS+MR',
  heading: 'Synthetic',
  title: 'Synthetic comparison',
  comparison: {
    origin: 'synthetic',
    paths: [
      { id: 'A', step: 'one', result: 'two' },
      { id: 'B', step: 'three', result: 'four' },
    ],
  },
  extraDiagrams: [],
  details: [],
  directions: [
    { modifier: 'MR', target: 'AS', qualification: '', text: 'synthetic one', review: 'draft' },
    { modifier: 'AS', target: 'MR', qualification: '', text: 'synthetic two', review: 'draft' },
  ],
  body: '',
  sourceLines: [1, 2],
  review: 'draft',
  publication: 'withheld',
};
const draft: InteractionDraft = {
  schemaVersion: 2,
  sourceDigest: 'synthetic-digest',
  review: 'draft',
  publication: 'withheld',
  records: [card],
  fixtures: [],
  sharedSections: [],
  counts: { pairs: 1, directions: 2, diagrams: 1, fixtures: 0 },
};
describe('independent direction review export', () => {
  it('round trips one direction without granting publication or reciprocal review', () => {
    const record = {
      card: card.id,
      target: 'AS',
      digest: draftDirectionDigest(draft, card, 'AS'),
      status: 'reviewed',
      comment: '',
    };
    const input = {
      schemaVersion: 2,
      reviewer: 'SME',
      date: '2026-12-25',
      signoff: 'clinical-review-not-publication',
      records: [record],
      publication: false,
    };
    expect(validateDraftReviewExport(input, draft)).toEqual(input);
    expect(draftDirectionDigest(draft, card, 'MR')).not.toBe(record.digest);
    for (const wrong of [
      { ...input, publication: true },
      { ...input, records: [record, record] },
      { ...input, records: [{ ...record, digest: 'stale' }] },
      { ...input, records: [{ ...record, target: 'PR' }] },
      { ...input, records: [{ ...record, status: 'changes' }] },
      { ...input, records: [] },
    ])
      expect(() => validateDraftReviewExport(wrong, draft)).toThrow();
  });
});
