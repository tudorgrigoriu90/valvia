import { describe, it, expect } from 'vitest';
import { indexReview, digestRecord, acceptDecision, isReviewed, isPublished, type ReviewNode } from './review';
const base: ReviewNode[] = [
  { id: 'frame:01B', kind: 'frame', payload: { sha: 'v4' }, dependencies: [], status: 'draft' },
  { id: 'label:la', kind: 'label', payload: { p: [1, 2] }, dependencies: ['frame:01B'], status: 'draft' },
  { id: 'quiz:la', kind: 'quiz', payload: { answer: 'la' }, dependencies: ['label:la'], status: 'draft' },
  { id: 'frame:02A', kind: 'frame', payload: { sha: 'v4' }, dependencies: [], status: 'draft' },
];
describe('review dependency and publication gates', () => {
  it('invalidates dependent decisions but preserves unrelated exact content', () => {
    const map = indexReview(base),
      digest = digestRecord('quiz:la', map),
      unrelated = digestRecord('frame:02A', map);
    const changed = indexReview(base.map((n) => (n.id === 'frame:01B' ? { ...n, payload: { sha: 'v5' } } : n)));
    expect(digestRecord('quiz:la', changed)).not.toBe(digest);
    expect(digestRecord('frame:02A', changed)).toBe(unrelated);
    expect(() =>
      acceptDecision({ id: 'quiz:la', digest, status: 'reviewed', reviewer: 'SME', date: '2026-12-25' }, changed),
    ).toThrow('Stale');
  });
  it('accepts a precise clinical review without equating it to publication', () => {
    const map = indexReview(base);
    const approved = acceptDecision(
      {
        id: 'frame:01B',
        digest: digestRecord('frame:01B', map),
        status: 'reviewed',
        reviewer: 'SME',
        date: '2026-12-25',
      },
      map,
    );
    expect(approved.status).toBe('reviewed');
    expect(approved.publication).toBeUndefined();
    expect(() =>
      acceptDecision(
        {
          id: 'frame:01B',
          digest: digestRecord('frame:01B', map),
          status: 'published',
          reviewer: 'SME',
          date: '2026-12-25',
        },
        map,
      ),
    ).toThrow();
  });
  it('fails duplicate IDs, missing dependencies and cycles', () => {
    const [first, second] = base;
    if (!first || !second) throw new Error('Bad test fixture');
    expect(() => indexReview([...base, first])).toThrow();
    expect(() => indexReview([second])).toThrow();
    expect(() => indexReview([{ ...first, dependencies: ['quiz:la'] }, ...base.slice(1)])).toThrow();
  });
  it('requires reviewed dependency chain plus explicit separate publication', () => {
    const map = indexReview(base);
    const date = '2026-12-25';
    const reviewed = base.map((n) =>
      acceptDecision({ id: n.id, digest: digestRecord(n.id, map), status: 'reviewed', reviewer: 'SME', date }, map),
    );
    const approved = indexReview(reviewed);
    expect(isReviewed('quiz:la', approved)).toBe(true);
    expect(isPublished('quiz:la', approved)).toBe(false);
    const published = indexReview(
      reviewed.map((n) =>
        n.id === 'quiz:la'
          ? { ...n, publication: { digest: digestRecord(n.id, approved), approvedBy: 'ovidiu40k', date } }
          : n,
      ),
    );
    expect(isPublished('quiz:la', published)).toBe(true);
    const revoked = indexReview(
      [...published.values()].map((n) => (n.id === 'frame:01B' ? { ...n, status: 'retired' } : n)),
    );
    expect(isPublished('quiz:la', revoked)).toBe(false);
    expect(isReviewed('frame:02A', revoked)).toBe(true);
  });
});
