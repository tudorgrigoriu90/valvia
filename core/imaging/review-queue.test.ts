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
        unit: 'mm',
        quantity: 'length',
        registryMethodNote: '',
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
    occurrenceDetails: [],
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
  it('binds source-checked draft acquisition notes to a stable source and exact frame', () => {
    const sourceNotes = [
      {
        view: '01',
        population: 'adult' as const,
        text: 'Synthetic acquisition note',
        source: 'ASE comprehensive adult TTE',
        edition: '2019',
        locator: 'Test locator',
        url: 'https://example.test',
        state: 'source-checked-draft',
        hold: 'Clinical review pending',
      },
    ];
    const candidate: Intake = { ...intake, viewHolds: intake.viewHolds.map((v) => ({ ...v, sourceNotes })) };
    const result = buildReviewQueue(manifest, candidate);
    const acquisition = result.nodes.find((n) => n.id === 'acquisition:01');
    expect(acquisition?.dependencies).toEqual(['frame:01A', 'source:ase-2019-comprehensive-tte-2019']);
    expect(acquisition?.status).toBe('held');
    expect(result.nodes.find((n) => n.id === 'source:ase-2019-comprehensive-tte-2019')?.status).toBe('held');
  });
});
