import { describe, it, expect } from 'vitest';
import {
  indexEditions,
  validatePairV2,
  eligiblePairV2,
  directionDigest,
  pairDigest,
  type EditionSource,
  type PairV2,
  type ClaimV2,
} from './v2';
const source: EditionSource = {
  id: 'synthetic',
  edition: '2025',
  year: 2025,
  role: 'guideline',
  title: 'Synthetic only',
  url: 'https://example.com/guideline',
  locators: [
    { id: 'd9', kind: 'diagnostic-table', label: 'Diagnostic table 9' },
    { id: 'r9', kind: 'recommendation-table', label: 'Recommendation table 9' },
  ],
  review: 'reviewed',
  reuse: 'public-link',
};
const claim: ClaimV2 = {
  text: 'Synthetic claim',
  kind: 'diagnostic',
  citations: [{ source: 'synthetic', edition: '2025', locator: 'd9', kind: 'diagnostic-table' }],
};
const base: PairV2 = {
  schemaVersion: 2,
  id: 'VI01',
  pair: ['AS', 'MR'],
  scope: 'adult-native-stable',
  directions: [
    {
      modifier: 'MR',
      target: 'AS',
      conditions: [claim],
      claims: [claim],
      effect: 'insufficient-evidence',
      methodNotes: [],
    },
    {
      modifier: 'AS',
      target: 'MR',
      conditions: [claim],
      claims: [claim],
      effect: 'insufficient-evidence',
      methodNotes: [],
    },
  ],
  shared: [claim],
  comparison: {
    origin: 'synthetic',
    paths: [
      { id: 'A', step: 'one', result: 'two' },
      { id: 'B', step: 'three', result: 'four' },
    ],
    interpretation: claim,
    limitations: claim,
  },
  status: 'draft',
};
const methods = new Set<string>();
describe('version 2 independent pair gates', () => {
  it('holds draft, review-only and stale or missing direction decisions', () => {
    const editions = indexEditions([source]);
    validatePairV2(base, editions, methods);
    expect(eligiblePairV2(base, editions, methods)).toBe(false);
    const date = '2026-12-25';
    const directions = base.directions.map((d) => ({
      ...d,
      review: { reviewer: 'SME', date, digest: directionDigest(base, d, editions) },
    })) as unknown as PairV2['directions'];
    const reviewed = { ...base, directions, status: 'reviewed' as const };
    expect(eligiblePairV2(reviewed, editions, methods)).toBe(false);
    const published = {
      ...reviewed,
      status: 'published' as const,
      publication: { reviewer: 'ovidiu40k', date, digest: pairDigest(reviewed, editions) },
    };
    expect(eligiblePairV2(published, editions, methods)).toBe(true);
    expect(
      eligiblePairV2({ ...published, publication: { ...published.publication, reviewer: 'other' } }, editions, methods),
    ).toBe(false);
    const changed = {
      ...published,
      directions: [{ ...directions[0], claims: [{ ...claim, text: 'Changed' }] }, directions[1]] as const,
    };
    expect(eligiblePairV2(changed, editions, methods)).toBe(false);
    expect(
      eligiblePairV2(
        {
          ...published,
          directions: [
            { ...directions[0], review: { ...directions[0].review, digest: 'stale', date, reviewer: 'SME' } },
            directions[1],
          ],
        },
        editions,
        methods,
      ),
    ).toBe(false);
  });
  it('rejects removed, stale-edition, missing and swapped diagnostic/recommendation locators', () => {
    const editions = indexEditions([source]);
    for (const changed of [
      { ...claim, citations: [] },
      { ...claim, citations: [{ source: 'missing', edition: '2025', locator: 'd9', kind: 'diagnostic-table' }] },
      { ...claim, citations: [{ source: 'synthetic', edition: '2016', locator: 'd9', kind: 'diagnostic-table' }] },
      { ...claim, citations: [{ source: 'synthetic', edition: '2025', locator: 'missing', kind: 'diagnostic-table' }] },
      { ...claim, kind: 'recommendation', recommendationClass: 'I' },
      { ...claim, citations: [{ source: 'synthetic', edition: '2025', locator: 'r9', kind: 'diagnostic-table' }] },
      { ...claim, recommendationClass: 'I' },
    ])
      expect(() => {
        validatePairV2({ ...base, shared: [changed as ClaimV2] }, editions, methods);
      }).toThrow();
    expect(() => {
      validatePairV2(base, indexEditions([{ ...source, review: 'retired' }]), methods);
    }).toThrow();
  });
  it('rejects private source links, duplicate editions, and absent directions', () => {
    expect(() => indexEditions([source, source])).toThrow();
    expect(() => indexEditions([{ ...source, url: 'https://drive.google.com/file/x' }])).toThrow();
    expect(() => {
      validatePairV2(
        { ...base, directions: [base.directions[0], base.directions[0]] },
        indexEditions([source]),
        methods,
      );
    }).toThrow();
  });
});
