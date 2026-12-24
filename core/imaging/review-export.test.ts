import { describe, it, expect } from 'vitest';
import { validateReviewExport } from './review-export';
import type { QueueItem } from './review-queue';
const queue: QueueItem[] = [
  {
    id: 'label:01A',
    kind: 'label',
    title: 'synthetic',
    state: 'held',
    reason: 'unreviewed',
    owner: 'echo-sme',
    digest: 'abc',
    frame: '01A',
  },
  {
    id: 'method:test',
    kind: 'method',
    title: 'synthetic',
    state: 'draft',
    reason: 'unreviewed',
    owner: 'echo-sme',
    digest: 'def',
  },
];
const decision = {
  id: 'label:01A',
  digest: 'abc',
  disposition: 'changes-requested',
  comment: 'Synthetic annotation test',
  coordinateNotes: 'x=1 y=2',
};
const valid = {
  schemaVersion: 1,
  reviewer: 'Synthetic reviewer',
  date: '2026-12-25',
  signoff: 'review-notes-only',
  decisions: [decision],
};
describe('review note import is not approval', () => {
  it('round trips one review export', () => {
    expect(validateReviewExport(JSON.parse(JSON.stringify(valid)) as unknown, queue)).toEqual(valid);
  });
  it.each([
    null,
    [],
    {},
    { ...valid, schemaVersion: 2 },
    { ...valid, reviewer: '' },
    { ...valid, date: '2026-02-31' },
    { ...valid, signoff: 'published' },
    { ...valid, decisions: [] },
    { ...valid, publish: true },
  ])('rejects invalid envelope %s', (input) => {
    expect(() => validateReviewExport(input, queue)).toThrow();
  });
  it.each([
    { ...decision, id: 'label:02A' },
    { ...decision, digest: 'stale' },
    { ...decision, disposition: 'approved' },
    { ...decision, comment: '', coordinateNotes: '' },
    { ...decision, id: 'method:test', digest: 'def' },
    { ...decision, comment: 4 },
    { ...decision, extra: 'x' },
  ])('rejects invalid decision %s', (row) => {
    expect(() => validateReviewExport({ ...valid, decisions: [row] }, queue)).toThrow();
  });
  it('detects duplicates', () => {
    expect(() => validateReviewExport({ ...valid, decisions: [decision, decision] }, queue)).toThrow();
  });
});
