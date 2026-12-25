import { describe, it, expect } from 'vitest';
import { validateDraftSignals, type DraftSignal } from './draft-signals';
import { draftFigureDrawing, renderDraftFigure, validateDraftFigures, type DraftFigure } from './draft-figures';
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

describe('actual candidate figure dependencies', () => {
  const withEvidence: ImagingMethodV2 = {
    ...method,
    facts: [
      {
        field: 'geometry',
        text: 'Synthetic unit-test wording',
        condition: 'Test only',
        evidence: [
          {
            source: 'synthetic',
            edition: '2025',
            locator: 'test',
            role: 'review',
            state: 'candidate',
            rights: 'not-checked',
          },
        ],
      },
    ],
  };
  const draft: DraftFigure = {
    id: 'candidate-one',
    method: method.id,
    frame: '01A',
    renderSha256: 'test',
    title: 'Synthetic candidate',
    caption: 'Test only',
    evidenceField: 'geometry',
    status: 'draft',
    mark: { kind: 'linear', start: { x: 20, y: 30 }, end: { x: 60, y: 30 }, bar: 8 },
  };
  it('validates exact frame hash, source field and coordinate bounds', () => {
    expect(validateDraftFigures([draft], manifest, [withEvidence])).toEqual([draft]);
    expect(() => validateDraftFigures([{ ...draft, renderSha256: 'stale' }], manifest, [withEvidence])).toThrow();
    expect(() => validateDraftFigures([{ ...draft, evidenceField: 'missing' }], manifest, [withEvidence])).toThrow();
    expect(() => validateDraftFigures([draft, draft], manifest, [withEvidence])).toThrow();
    expect(() =>
      validateDraftFigures(
        [{ ...draft, mark: { kind: 'linear', start: { x: -1, y: 30 }, end: { x: 60, y: 30 }, bar: 8 } }],
        manifest,
        [withEvidence],
      ),
    ).toThrow();
  });
  it('updates figure and reference digest but does not approve any record', () => {
    const before = buildReviewQueue(manifest, { ...intake, methods: [withEvidence] });
    const after = buildReviewQueue(manifest, { ...intake, methods: [withEvidence], draftFigures: [draft] });
    for (const id of ['figure:synthetic', 'edge:synthetic-1']) {
      const row = after.items.find((i) => i.id === id);
      expect(row?.digest).not.toBe(before.items.find((i) => i.id === id)?.digest);
      expect(row?.state).toBe('held');
    }
    expect(after.items.find((i) => i.id === 'method:synthetic')?.digest).toBe(
      before.items.find((i) => i.id === 'method:synthetic')?.digest,
    );
  });
  it('repositions only the candidate overlay, invalidating dependent review digests without changing anatomy or method identity', () => {
    const view = manifest.views[0];
    const frame = view?.frames[0];
    if (!view || !frame) throw new Error('Missing synthetic frame fixture');
    const moved: DraftFigure = {
      ...draft,
      mark: { kind: 'linear', start: { x: 20, y: 45 }, end: { x: 60, y: 45 }, bar: 8 },
    };
    expect(validateDraftFigures([moved], manifest, [withEvidence])).toEqual([moved]);
    expect(renderDraftFigure(draft, frame).lines[0]?.points.y1).toBe(30);
    expect(renderDraftFigure(moved, frame).lines[0]?.points.y1).toBe(45);
    expect(moved.frame).toBe(draft.frame);
    expect(moved.method).toBe(draft.method);
    expect(moved.renderSha256).toBe(frame.renderSha256);
    const build = (figure: DraftFigure) =>
      buildReviewQueue(manifest, { ...intake, methods: [withEvidence], draftFigures: [figure] });
    const before = build(draft),
      after = build(moved);
    for (const id of ['figure:synthetic', 'edge:synthetic-1']) {
      expect(after.items.find((i) => i.id === id)?.digest).not.toBe(before.items.find((i) => i.id === id)?.digest);
      expect(after.items.find((i) => i.id === id)?.state).toBe('held');
    }
    for (const id of ['frame:01A', 'method:synthetic']) {
      const a = before.nodes.find((i) => i.id === id),
        b = after.nodes.find((i) => i.id === id);
      expect(a).toBeDefined();
      expect(b).toEqual(a);
    }
    const alternate = { ...frame, id: '01B' };
    expect(() => renderDraftFigure(moved, alternate)).toThrow();
    expect(() => renderDraftFigure(moved, { ...frame, renderSha256: 'changed' })).toThrow();
    const alternateManifest = { ...manifest, views: [{ ...view, frames: [frame, alternate] }] };
    expect(() =>
      validateDraftFigures([{ ...moved, frame: alternate.id }], alternateManifest, [withEvidence]),
    ).toThrow();
  });
  it('distinguishes an acquisition cursor from a displacement measurement', () => {
    const cursor = { kind: 'mmode-cursor' as const, start: { x: 10, y: 15 }, end: { x: 40, y: 70 } };
    expect(draftFigureDrawing(cursor, [0, 0, 100, 100]).lines).toHaveLength(1);
    expect(() => draftFigureDrawing({ ...cursor, end: { x: 120, y: 70 } }, [0, 0, 100, 100])).toThrow();
  });
  const point = (x: number, y: number) => ({ x, y });
  const signal: DraftSignal = {
    id: 'candidate-signal',
    method: method.id,
    title: 'Test trace',
    caption: 'Test only',
    evidenceField: 'geometry',
    status: 'draft',
    calibration: 'none',
    kind: 'spectral',
    bounds: [0, 0, 100, 100],
    baselineY: 60,
    traces: [
      { points: [point(10, 60), point(20, 25), point(30, 40), point(40, 60)], label: 'Envelope', kind: 'envelope' },
    ],
    labels: [],
    marks: [{ kind: 'peak', point: point(20, 25), baselineY: 60 }],
  };
  const signalMethod = { ...withEvidence, analysisRequired: true };
  it('rejects calibrated, off-trace, wrong-baseline and source-free candidate signals', () => {
    expect(validateDraftSignals([signal], [signalMethod])).toEqual([signal]);
    for (const invalid of [
      { ...signal, calibration: 'measured' },
      { ...signal, baselineY: 70 },
      { ...signal, evidenceField: 'not-sourced' },
      { ...signal, marks: [{ kind: 'peak', point: point(21, 25), baselineY: 60 }] },
      { ...signal, marks: [{ kind: 'vti', points: [point(20, 25), point(40, 60)] }] },
      { ...signal, marks: [{ kind: 'time-interval', start: point(20, 25), end: point(40, 60), spanY: 80 }] },
      { ...signal, kind: 'mmode' },
      { ...signal, bounds: [0, 0, 100] },
    ])
      expect(() => validateDraftSignals([invalid], [signalMethod])).toThrow();
    expect(() => validateDraftSignals([signal, signal], [signalMethod])).toThrow();
    expect(() => validateDraftSignals([signal], [withEvidence])).toThrow();
    for (const mark of [
      { kind: 'deceleration', start: point(20, 25), fit: point(30, 40), baselineY: 60 },
      { kind: 'vti', points: signal.traces[0]?.points },
      { kind: 'time-interval', start: point(10, 60), end: point(40, 60), spanY: 80 },
    ])
      expect(validateDraftSignals([{ ...signal, marks: [mark] }], [signalMethod])).toHaveLength(1);
    const motion = {
      ...signal,
      kind: 'mmode',
      baselineY: undefined,
      traces: [{ kind: 'motion', label: 'motion', points: [point(10, 60), point(20, 25)] }],
      marks: [{ kind: 'mmode', start: point(10, 60), end: point(20, 25), spanX: 80 }],
    };
    expect(validateDraftSignals([motion], [signalMethod])).toHaveLength(1);
  });
  it('binds original candidate signal diagrams to the figure digest without clinical promotion', () => {
    const before = buildReviewQueue(manifest, { ...intake, methods: [signalMethod] });
    const after = buildReviewQueue(manifest, { ...intake, methods: [signalMethod], draftSignals: [signal] });
    const id = 'figure:synthetic';
    expect(after.items.find((i) => i.id === id)?.digest).not.toBe(before.items.find((i) => i.id === id)?.digest);
    expect(after.items.find((i) => i.id === id)?.state).toBe('held');
  });
});
