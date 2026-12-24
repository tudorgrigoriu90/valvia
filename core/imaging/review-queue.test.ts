import { describe, it, expect } from 'vitest';
import { buildReviewQueue, type Intake } from './review-queue';
import type { ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
const manifest: ImagingManifest = {
  schemaVersion: 1,
  views: [
    {
      id: '01',
      title: 'Synthetic PLAX',
      window: 'Parasternal',
      frames: [
        {
          id: '01A',
          view: '01',
          title: 'Synthetic',
          state: 'test',
          variant: '',
          collection: '',
          baseFrame: '01A',
          sourceSha256: 'test',
          renderSha256: 'test',
          asset: 'test.svg',
          viewBox: [0, 0, 100, 100],
          anatomyReview: { status: 'approved', date: '2026-12-24', revision: 'v4' },
          annotationReview: 'unreviewed',
        },
      ],
    },
  ],
  counts: { views: 1, frames: 1, drawings: 1 },
  clinicalReview: 'Anatomy only',
};
const method: ImagingMethodV2 = {
  schemaVersion: 2,
  id: 'synthetic',
  title: 'Synthetic method',
  parameterIds: ['synthetic'],
  unmappedVariables: [],
  population: 'adult',
  exclusions: [],
  modality: 'Echo',
  route: 'TTE',
  technique: '2D',
  requiredFrames: [{ role: 'acquisition', alternatives: ['01A'] }],
  candidateViews: ['01'],
  analysisRequired: false,
  facts: [],
  candidates: [
    {
      occurrence: 'test/block/anchor',
      source: 'synthetic',
      edition: '2025',
      parameter: 'synthetic',
      population: 'adult',
      technique: '2D',
      returnAnchor: 'anchor',
    },
  ],
  holds: [{ field: 'geometry', reason: 'unreviewed', owner: 'echo-sme', nextAction: 'review' }],
  lifecycle: 'held',
  origin: 'handoff',
};
const intake: Intake = {
  methods: [method],
  viewHolds: [{ view: '01', title: 'Synthetic', frames: ['01A'], hold: 'held', owner: 'echo-sme' }],
  inventory: {
    registeredParameters: 1,
    distinctObservedParameters: 1,
    parameters: [
      {
        id: 'synthetic',
        name: 'Synthetic',
        modalities: ['Echo'],
        disposition: 'held',
        reason: 'held',
        cellCount: 1,
        referenceOccurrenceCount: 1,
        linkedOccurrenceCount: 0,
        methodIds: [],
      },
    ],
    cells: [],
    referenceOccurrences: [],
    linkedOccurrenceKeys: [],
    unclassifiedParameters: [],
    invalidEdges: [],
    manualMappings: [],
    unlinkedReferenceOccurrences: [],
    orphanMethods: [],
  },
};
describe('shared private authoring graph', () => {
  it('generates frame, structure, quiz, acquisition, method, geometry, edge and inventory records with distinct digests', () => {
    const result = buildReviewQueue(manifest, intake);
    expect(result.nodes).toHaveLength(8);
    expect(result.items).toHaveLength(7);
    expect(new Set(result.items.map((x) => x.digest)).size).toBe(7);
    expect(result.items.every((x) => x.state === 'held')).toBe(true);
    const changed = {
      ...manifest,
      views: manifest.views.map((v) => ({ ...v, frames: v.frames.map((f) => ({ ...f, renderSha256: 'changed' })) })),
    };
    const after = buildReviewQueue(changed, intake);
    expect(after.items.find((i) => i.id === 'figure:synthetic')?.digest).not.toBe(
      result.items.find((i) => i.id === 'figure:synthetic')?.digest,
    );
    expect(after.items.find((i) => i.id === 'parameter:synthetic')?.digest).toBe(
      result.items.find((i) => i.id === 'parameter:synthetic')?.digest,
    );
  });
});
