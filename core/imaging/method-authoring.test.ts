import { describe, it, expect } from 'vitest';
import { parseMethodDraft, groupsSatisfied, indexDraftMethods, type MethodContext } from './method-authoring';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
const sample: ImagingMethodV2 = {
  schemaVersion: 2,
  id: 'synthetic-method',
  title: 'Synthetic only',
  parameterIds: ['synthetic'],
  unmappedVariables: [],
  population: 'adult',
  exclusions: [],
  modality: 'Echo',
  route: 'TTE',
  technique: '2D',
  requiredFrames: [
    { role: 'one', alternatives: ['15B'] },
    { role: 'two', alternatives: ['16B'] },
  ],
  candidateViews: ['15', '16'],
  analysisRequired: true,
  facts: [
    {
      field: 'timing',
      text: 'Synthetic',
      condition: 'test',
      evidence: [
        {
          source: 'synthetic-source',
          edition: '2025',
          locator: 'test',
          role: 'review',
          state: 'candidate',
          rights: 'not-checked',
        },
      ],
    },
  ],
  candidates: [
    {
      occurrence: 'test/block/anchor',
      source: 'synthetic-source',
      edition: '2025',
      parameter: 'synthetic',
      population: 'adult',
      technique: '2D',
      returnAnchor: 'anchor',
    },
  ],
  holds: [{ field: 'geometry', reason: 'synthetic', owner: 'echo-sme', nextAction: 'review' }],
  lifecycle: 'held',
  origin: 'handoff',
};
const frame = (id: string) => ({
  id,
  view: id.slice(0, 2),
  title: 'Synthetic',
  state: 'test',
  variant: '',
  collection: '',
  baseFrame: id,
  sourceSha256: 'test',
  renderSha256: 'test',
  asset: 'test.svg',
  viewBox: [0, 0, 100, 100] as const,
  anatomyReview: { status: 'approved' as const, date: '2026-12-24', revision: 'v4' as const },
  annotationReview: 'unreviewed' as const,
});
const context: MethodContext = {
  manifest: {
    schemaVersion: 1,
    views: ['15', '16'].map((id) => ({ id, title: 'Synthetic', window: 'Apical', frames: [frame(id + 'B')] })),
    counts: { views: 2, frames: 2, drawings: 2 },
    clinicalReview: 'test',
  },
  parameters: new Set(['synthetic']),
  editions: new Map([['synthetic-source', '2025']]),
  occurrences: [
    {
      key: 'test/block/anchor',
      topic: 'test',
      block: 'block',
      anchor: 'anchor',
      path: 'test/',
      title: 'test',
      heading: 'test',
      parameter: 'synthetic',
      label: 'test',
      ages: ['adult'],
      modalities: ['Echo'],
      techniques: ['TTE'],
      sources: ['synthetic-source'],
      labelled: true,
      reviewed: true,
    },
  ],
};
describe('private method schema and exact candidate association', () => {
  it('validates exact record while retaining hold', () => {
    expect(parseMethodDraft(sample, context)).toEqual(sample);
    expect(groupsSatisfied(sample, ['15B'])).toBe(false);
    expect(groupsSatisfied(sample, ['15B', '16B'])).toBe(true);
    expect(groupsSatisfied({ ...sample, requiredFrames: [] }, ['15B', '16B'])).toBe(false);
    expect(indexDraftMethods([sample]).get(sample.id)).toBe(sample);
    expect(() => indexDraftMethods([sample, sample])).toThrow();
  });
  it.each([
    { ...sample, lifecycle: 'published' },
    { ...sample, parameterIds: ['unknown'] },
    { ...sample, candidateViews: ['14'] },
    { ...sample, requiredFrames: [{ role: 'one', alternatives: ['15A'] }] },
    {
      ...sample,
      requiredFrames: [
        { role: 'one', alternatives: ['15B'] },
        { role: 'one', alternatives: ['16B'] },
      ],
    },
    { ...sample, population: 'paediatric' },
    { ...sample, technique: 'CW' },
    { ...sample, candidates: [{ ...sample.candidates[0], source: 'different-source' }] },
    { ...sample, candidates: [{ ...sample.candidates[0], returnAnchor: 'wrong' }] },
    { ...sample, facts: [{ ...sample.facts[0], evidence: [{ ...sample.facts[0]?.evidence[0], edition: '2016' }] }] },
  ])('rejects incoherent method %s', (value) => {
    expect(() => parseMethodDraft(value, context)).toThrow();
  });
  it('refuses unreviewed, ambiguous or non-TTE rows', () => {
    const row = context.occurrences[0];
    if (!row) throw new Error('test fixture');
    for (const patch of [
      { reviewed: false },
      { labelled: false },
      { ages: ['adult', 'paediatric'] },
      { modalities: ['CMR'] },
      { techniques: ['unspecified'] },
      { sources: ['synthetic-source', 'another'] },
      { parameter: 'wrong' },
      { key: 'different' },
    ])
      expect(() => parseMethodDraft(sample, { ...context, occurrences: [{ ...row, ...patch }] })).toThrow();
  });
});
