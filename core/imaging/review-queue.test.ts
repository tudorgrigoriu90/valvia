import { describe, it, expect } from 'vitest';
import { validateDraftComponents } from './draft-components';
import {
  acquisitionSchematicDrawing,
  validateAcquisitionSchematics,
  type DraftAcquisitionSchematic,
} from './draft-acquisition-schematic';
import { colourRadiusDrawing, convergenceShell, validateDraftColour, type DraftColour } from './draft-colour';
import { validateDraftLabels, type DraftLabel } from './draft-labels';
import { halfPressurePoint, validateDraftSignals, type DraftSignal } from './draft-signals';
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
  it('enforces exact orthogonal paired diameter axes through one midpoint', () => {
    const paired = {
      kind: 'axis-pair' as const,
      start: { x: 10, y: 50 },
      end: { x: 90, y: 50 },
      otherStart: { x: 50, y: 10 },
      otherEnd: { x: 50, y: 90 },
      bar: 5,
    };
    expect(draftFigureDrawing(paired, [0, 0, 100, 100]).lines).toHaveLength(6);
    expect(() => draftFigureDrawing({ ...paired, otherEnd: { x: 55, y: 90 } }, [0, 0, 100, 100])).toThrow();
    expect(() =>
      draftFigureDrawing({ ...paired, otherStart: { x: 51, y: 10 }, otherEnd: { x: 51, y: 90 } }, [0, 0, 100, 100]),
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

describe('draft teaching callouts', () => {
  const note = {
    view: '01',
    population: 'adult' as const,
    text: 'Synthetic anatomy context',
    source: 'ASE comprehensive adult TTE',
    edition: '2019',
    locator: 'Test locator',
    url: 'https://example.test',
    state: 'source-checked-draft',
    hold: 'Review pending',
  };
  const label: DraftLabel = {
    frame: '01A',
    renderSha256: 'test',
    structure: 'synthetic',
    term: 'Test structure',
    abbreviation: 'TS',
    anchor: { x: 40, y: 40 },
    position: { x: 50, y: 45 },
    sourceKey: 'ase-2019-comprehensive-tte-2019',
    sourceLocator: note.locator,
    status: 'draft',
  };
  it('requires exact artwork, view-specific source, separate identity and in-bounds non-overlapping label geometry', () => {
    expect(validateDraftLabels([label], manifest, [note])).toEqual([label]);
    for (const invalid of [
      { ...label, renderSha256: 'stale' },
      { ...label, sourceLocator: 'other' },
      { ...label, status: 'reviewed' },
      { ...label, quizEligible: true },
      { ...label, position: { x: 99, y: 99 } },
    ])
      expect(() => validateDraftLabels([invalid], manifest, [note])).toThrow();
    expect(() => validateDraftLabels([label], manifest, [{ ...note, view: '02' }])).toThrow();
    expect(() => validateDraftLabels([label, label], manifest, [note])).toThrow();
    expect(() =>
      validateDraftLabels([label, { ...label, structure: 'other', abbreviation: 'OT' }], manifest, [note]),
    ).toThrow();
  });
  it('binds draft label and source digests to the anatomy and quiz review records without creating quiz truth', () => {
    const sourced = { ...intake, viewHolds: intake.viewHolds.map((v) => ({ ...v, sourceNotes: [note] })) };
    const before = buildReviewQueue(manifest, sourced);
    const after = buildReviewQueue(manifest, { ...sourced, draftLabels: [label] });
    for (const id of ['label:01A', 'quiz:01A']) {
      expect(after.items.find((i) => i.id === id)?.digest).not.toBe(before.items.find((i) => i.id === id)?.digest);
      expect(after.items.find((i) => i.id === id)?.state).toBe('held');
    }
    expect(after.nodes.find((n) => n.id === 'quiz:01A')?.payload).toMatchObject({ questions: [] });
    expect(after.nodes.find((n) => n.id === 'frame:01A')).toEqual(before.nodes.find((n) => n.id === 'frame:01A'));
  });
});

describe('native MR colour convergence candidate', () => {
  const colour: DraftColour = {
    id: 'native-mr-pisa-convergence',
    method: 'pisa-radius-adult',
    lesion: 'native-MR',
    phase: 'systole',
    display: 'apical-jet-away',
    calibration: 'none',
    evidenceField: 'radius-convention',
    status: 'draft',
    orifice: { x: 250, y: 187 },
    radius: 66,
    outerRadius: 105,
  };
  const mr: ImagingMethodV2 = {
    ...method,
    id: 'pisa-radius-adult',
    technique: 'colour',
    analysisRequired: true,
    facts: [
      {
        field: 'radius-convention',
        text: 'Synthetic review fact',
        condition: 'Test only',
        evidence: [
          {
            source: 'ase-2017-native-regurgitation',
            edition: '2017',
            locator: 'Test',
            role: 'review',
            state: 'candidate',
            rights: 'not-checked',
          },
        ],
      },
    ],
  };
  it('binds exact first aliasing shell to radius endpoint and uncalibrated MR scope', () => {
    expect(validateDraftColour([colour], [mr])).toEqual([colour]);
    const target = colourRadiusDrawing(colour).rings[1]?.point;
    expect(target).toEqual({ x: 250, y: 121 });
    expect(convergenceShell(colour.orifice, colour.radius)[20]).toEqual(target);
    expect(colourRadiusDrawing({ ...colour, radius: 55 }).rings[1]?.point.y).toBe(132);
    for (const bad of [
      { ...colour, lesion: 'AR' },
      { ...colour, display: 'toward' },
      { ...colour, calibration: 'mm' },
      { ...colour, phase: 'diastole' },
      { ...colour, radius: 100 },
      { ...colour, orifice: { x: 100, y: 187 } },
    ])
      expect(() => validateDraftColour([bad], [mr])).toThrow();
    expect(() => validateDraftColour([colour], [{ ...mr, facts: [] }])).toThrow();
    expect(() => validateDraftColour([colour], [{ ...mr, population: 'paediatric' }])).toThrow();
  });
  it('changes the figure digest, never clinical status or method identity', () => {
    const before = buildReviewQueue(manifest, { ...intake, methods: [mr] });
    const after = buildReviewQueue(manifest, { ...intake, methods: [mr], draftColour: [colour] });
    expect(after.items.find((i) => i.id === 'figure:pisa-radius-adult')?.digest).not.toBe(
      before.items.find((i) => i.id === 'figure:pisa-radius-adult')?.digest,
    );
    expect(after.items.find((i) => i.id === 'figure:pisa-radius-adult')?.state).toBe('held');
  });
});

describe('separate conceptual PW acquisition diagrams', () => {
  const lvot: DraftAcquisitionSchematic = {
    id: 'lvot-pw-preacceleration',
    method: 'lvot-vti-adult',
    kind: 'lvot',
    evidenceField: 'quality-modal',
    status: 'draft',
    calibration: 'none',
    focus: { x: 245, y: 135 },
    wrongFocus: { x: 345, y: 135 },
  };
  const pv: DraftAcquisitionSchematic = {
    id: 'pv-pw-identified-vein',
    method: 'pulmonary-venous-flow-adult',
    kind: 'pv',
    evidenceField: 'sample-depth',
    status: 'draft',
    calibration: 'none',
    focus: { x: 254, y: 135 },
  };
  const scoped = (s: DraftAcquisitionSchematic): ImagingMethodV2 => ({
    ...method,
    id: s.method,
    technique: 'PW',
    facts: [
      {
        field: s.evidenceField,
        text: 'Synthetic source test',
        condition: 'Test only',
        evidence: [
          {
            source: s.kind === 'lvot' ? 'eacvi-ase-2017-aortic-stenosis' : 'ase-2025-diastolic-function',
            edition: s.kind === 'lvot' ? '2017' : '2025',
            locator: 'Test',
            role: 'review',
            state: 'candidate',
            rights: 'not-checked',
          },
        ],
      },
    ],
  });
  it('binds original conceptual gate to the appropriate source and exact upstream/inside-vein region, with no numerical calibration', () => {
    const methods = [scoped(lvot), scoped(pv)];
    expect(validateAcquisitionSchematics([lvot, pv], methods)).toEqual([lvot, pv]);
    expect(acquisitionSchematicDrawing(lvot).lines[1]?.points.x1).toBe(238);
    expect(acquisitionSchematicDrawing(lvot, true).lines[1]?.points.x1).toBe(338);
    expect(() => acquisitionSchematicDrawing(pv, true)).toThrow();
    for (const bad of [
      { ...lvot, focus: { x: 345, y: 135 } },
      { ...lvot, wrongFocus: { x: 245, y: 135 } },
      { ...pv, focus: { x: 160, y: 135 } },
      { ...pv, calibration: 'mm' },
    ])
      expect(() => validateAcquisitionSchematics([bad], methods)).toThrow();
    expect(() => validateAcquisitionSchematics([lvot], [{ ...scoped(lvot), facts: [] }])).toThrow();
  });
  it('changes the private figure digest but keeps method and clinical state distinct', () => {
    const base = { ...intake, methods: [scoped(lvot)] };
    const before = buildReviewQueue(manifest, base),
      after = buildReviewQueue(manifest, { ...base, draftAcquisitionSchematics: [lvot] });
    expect(after.items.find((i) => i.id === 'figure:lvot-vti-adult')?.digest).not.toBe(
      before.items.find((i) => i.id === 'figure:lvot-vti-adult')?.digest,
    );
    expect(after.items.find((i) => i.id === 'figure:lvot-vti-adult')?.state).toBe('held');
  });
});

describe('derived method source-specific component binding', () => {
  const fact: ImagingMethodV2['facts'][number] = {
    field: 'component',
    text: 'Synthetic test',
    condition: 'Test only',
    evidence: [
      {
        source: 'synthetic',
        edition: '2025',
        locator: 'Test',
        role: 'review' as const,
        state: 'candidate' as const,
        rights: 'not-checked' as const,
      },
    ],
  };
  const component: ImagingMethodV2 = { ...method, id: 'component', technique: 'PW', facts: [fact], candidates: [] };
  const derived: ImagingMethodV2 = { ...method, id: 'derived', technique: 'derived', facts: [fact], candidates: [] };
  const link = {
    derived: 'derived',
    field: 'component',
    method: 'component',
    technique: 'PW' as const,
    source: 'synthetic',
    edition: '2025',
  };
  const draft: Intake = { ...intake, methods: [component, derived], draftComponents: [link] };
  it('links explicit acquisition review dependencies without publication or parameter inference', () => {
    const r = buildReviewQueue(manifest, draft);
    expect(r.nodes.find((n) => n.id === 'method:derived')?.dependencies).toContain('figure:component');
    expect(r.nodes.find((n) => n.id === 'method:component')?.dependencies).not.toContain('figure:derived');
    expect(r.items.find((n) => n.id === 'method:derived')?.state).toBe('held');
    const without = buildReviewQueue(manifest, { ...draft, draftComponents: [] });
    expect(r.items.find((n) => n.id === 'method:derived')?.digest).not.toBe(
      without.items.find((n) => n.id === 'method:derived')?.digest,
    );
    const moved = buildReviewQueue(manifest, {
      ...draft,
      draftFigures: [
        {
          id: 'test',
          method: 'component',
          frame: '01A',
          renderSha256: 'test',
          title: 'Synthetic',
          caption: 'Test',
          evidenceField: 'component',
          status: 'draft',
          mark: { kind: 'linear', start: { x: 10, y: 30 }, end: { x: 40, y: 30 }, bar: 5 },
        },
      ],
    });
    expect(moved.items.find((n) => n.id === 'method:derived')?.digest).not.toBe(
      r.items.find((n) => n.id === 'method:derived')?.digest,
    );
    expect(moved.items.find((n) => n.id === 'method:derived')?.state).toBe('held');
  });
  it('rejects invalid raw records, unknown identities, source and field mismatch, duplicates, incompatible scopes and derived target', () => {
    for (const raw of [
      null,
      {},
      [null],
      ['bad'],
      [{ ...link, derived: 'missing' }],
      [{ ...link, method: 'missing' }],
      [{ ...link, derived: 'component' }],
      [{ ...link, method: 'derived' }],
      [{ ...link, field: '' }],
      [{ ...link, field: 'missing' }],
      [{ ...link, source: '' }],
      [{ ...link, edition: '' }],
      [{ ...link, edition: 'wrong' }],
      [{ ...link, technique: '' }],
      [{ ...link, technique: 'derived' }],
      [{ ...link, technique: 'CW' }],
      [link, link],
    ]) {
      expect(() => validateDraftComponents(raw, draft.methods)).toThrow();
    }
    for (const changed of [
      { ...component, population: 'paediatric' as const },
      { ...component, route: 'TEE' as const },
      { ...component, modality: 'CMR' as const },
      { ...component, facts: [] },
      { ...component, facts: [{ ...fact, evidence: [{ ...fact.evidence[0], state: 'held' as const }] }] },
    ]) {
      expect(() => validateDraftComponents([link], [derived, changed as ImagingMethodV2])).toThrow();
    }
  });
});

describe('timed PR end-diastolic velocity is not early peak velocity', () => {
  const pr: ImagingMethodV2 = {
    ...method,
    id: 'native-pr-cw-adult',
    technique: 'CW',
    analysisRequired: true,
    facts: [
      {
        field: 'end-diastolic-velocity',
        text: 'Test only',
        condition: 'Test only',
        evidence: [
          {
            source: 'synthetic',
            edition: '2025',
            locator: 'Test',
            role: 'review',
            state: 'candidate',
            rights: 'not-checked',
          },
        ],
      },
    ],
  };
  const signal: DraftSignal = {
    id: 'pr-end-diastolic',
    method: pr.id,
    title: 'Test',
    caption: 'Test',
    evidenceField: 'end-diastolic-velocity',
    status: 'draft',
    calibration: 'none',
    kind: 'spectral',
    bounds: [0, 0, 100, 100],
    baselineY: 35,
    traces: [
      {
        label: 'Test',
        kind: 'envelope',
        points: [
          { x: 10, y: 35 },
          { x: 20, y: 80 },
          { x: 50, y: 60 },
          { x: 85, y: 47 },
          { x: 86, y: 35 },
        ],
      },
    ],
    labels: [],
    marks: [{ kind: 'linear', start: { x: 85, y: 35 }, end: { x: 85, y: 47 }, bar: 5 }],
  };
  it('requires the vertical timed sample at the final nonzero point of the same PR envelope', () => {
    expect(validateDraftSignals([signal], [pr])).toEqual([signal]);
    const bad = [
      { kind: 'linear', start: { x: 20, y: 35 }, end: { x: 20, y: 80 }, bar: 5 },
      { kind: 'linear', start: { x: 85, y: 34 }, end: { x: 85, y: 47 }, bar: 5 },
      { kind: 'linear', start: { x: 84, y: 35 }, end: { x: 85, y: 47 }, bar: 5 },
      { kind: 'linear', start: { x: 86, y: 35 }, end: { x: 86, y: 35 }, bar: 5 },
      { kind: 'linear', start: { x: 50, y: 35 }, end: { x: 50, y: 60 }, bar: 5 },
    ];
    for (const mark of bad) expect(() => validateDraftSignals([{ ...signal, marks: [mark] }], [pr])).toThrow();
    expect(() => validateDraftSignals([{ ...signal, method: 'other' }], [{ ...pr, id: 'other' }])).toThrow();
    expect(() =>
      validateDraftSignals(
        [{ ...signal, evidenceField: 'early-velocity' }],
        [{ ...pr, facts: pr.facts.map((f) => ({ ...f, field: 'early-velocity' })) }],
      ),
    ).toThrow();
  });
});

describe('separate schematic pressure half-time and prosthetic ejection timing', () => {
  const fact = {
    field: 'pht',
    text: 'Synthetic',
    condition: 'Test only',
    evidence: [
      {
        source: 'synthetic',
        edition: '2025',
        locator: 'Test',
        role: 'review' as const,
        state: 'candidate' as const,
        rights: 'not-checked' as const,
      },
    ],
  } satisfies ImagingMethodV2['facts'][number];
  const methodMS: ImagingMethodV2 = {
    ...method,
    id: 'rheumatic-ms-cw-adult',
    technique: 'CW',
    analysisRequired: true,
    facts: [fact],
  };
  const base = 100;
  const start = { x: 25, y: 20 };
  const points = [{ x: 10, y: 100 }, start, { x: 45, y: 40 }, { x: 65, y: 60 }, { x: 105, y: 100 }];
  const half = { x: 25 + 80 * (1 - 1 / Math.SQRT2), y: 100 - 80 / Math.SQRT2 };
  const mark = { kind: 'time-interval' as const, start, end: half, spanY: 125 };
  const signal: DraftSignal = {
    id: 'pht-test',
    method: methodMS.id,
    title: 'Test',
    caption: 'Test',
    evidenceField: 'pht',
    status: 'draft',
    calibration: 'none',
    kind: 'spectral',
    bounds: [0, 0, 200, 150],
    baselineY: base,
    traces: [{ kind: 'envelope', label: 'Test', points }],
    labels: [],
    marks: [mark],
  };
  it('uses the first same-slope half-pressure crossing on either side of the zero baseline', () => {
    const result = halfPressurePoint(points, start, base);
    expect(result?.x).toBeCloseTo(half.x, 8);
    expect(result?.y).toBeCloseTo(half.y, 8);
    const flipped = points.map((p) => ({ x: p.x, y: 2 * base - p.y }));
    const down = halfPressurePoint(flipped, { x: 25, y: 180 }, base);
    expect(down?.y).toBeCloseTo(2 * base - half.y, 8);
    expect(validateDraftSignals([signal], [methodMS])).toEqual([signal]);
    for (const bad of [
      { ...mark, end: { x: 65, y: 60 } },
      { ...mark, end: { x: 105, y: 100 } },
      { ...mark, start: { x: 45, y: 40 } },
      { ...mark, end: { x: half.x + 1, y: half.y } },
    ])
      expect(() => validateDraftSignals([{ ...signal, marks: [bad] }], [methodMS])).toThrow();
  });
  it('rejects missing peak, zero or nonfinite amplitude, nonmonotone/vertical and non-linear decay', () => {
    expect(halfPressurePoint(points, { x: 200, y: 20 }, base)).toBeUndefined();
    expect(halfPressurePoint(points, { x: 10, y: 100 }, base)).toBeUndefined();
    expect(halfPressurePoint([{ x: 1, y: Infinity }], { x: 1, y: Infinity }, base)).toBeUndefined();
    expect(halfPressurePoint([start, { x: 25, y: 45 }], start, base)).toBeUndefined();
    expect(halfPressurePoint([start, { x: 40, y: 18 }], start, base)).toBeUndefined();
    expect(halfPressurePoint([start, { x: 40, y: 101 }], start, base)).toBeUndefined();
    expect(halfPressurePoint([start, { x: 40, y: 30 }, { x: 60, y: 70 }], start, base)).toBeUndefined();
    expect(halfPressurePoint([start, { x: 30, y: 25 }], start, base)).toBeUndefined();
  });
  it('requires onset-to-peak and onset-to-end of one ejection envelope for prosthetic timing', () => {
    const prosthetic: ImagingMethodV2 = {
      ...methodMS,
      id: 'prosthetic-av-cw-adult',
      facts: [{ ...fact, field: 'timing' }],
    };
    const onset = { x: 10, y: 100 },
      end = { x: 105, y: 100 };
    const at = { kind: 'time-interval' as const, start: onset, end: start, spanY: 10 };
    const et = { kind: 'time-interval' as const, start: onset, end, spanY: 125 };
    const timing = { ...signal, method: prosthetic.id, evidenceField: 'timing', marks: [at, et] };
    expect(validateDraftSignals([timing], [prosthetic])).toEqual([timing]);
    expect(() => validateDraftSignals([{ ...timing, marks: [at] }], [prosthetic])).toThrow();
    const other = {
      kind: 'envelope' as const,
      label: 'Second trace',
      points: [
        { x: 110, y: 100 },
        { x: 120, y: 25 },
        { x: 170, y: 100 },
      ],
    };
    expect(() =>
      validateDraftSignals(
        [
          {
            ...timing,
            traces: [...timing.traces, other],
            marks: [at, { ...et, start: { x: 110, y: 100 }, end: { x: 170, y: 100 } }],
          },
        ],
        [prosthetic],
      ),
    ).toThrow();

    for (const bad of [
      { ...at, end: { x: 45, y: 40 } },
      { ...at, start: { x: 12, y: 100 } },
      { ...et, end: { x: 90, y: 100 } },
    ])
      expect(() => validateDraftSignals([{ ...timing, marks: [bad] }], [prosthetic])).toThrow();
    expect(() => validateDraftSignals([{ ...timing, kind: 'mmode', baselineY: undefined }], [prosthetic])).toThrow();
  });
});

describe('descending-aortic late reverse velocity', () => {
  const pw: ImagingMethodV2 = {
    ...method,
    id: 'native-ar-descending-pw-adult',
    technique: 'PW',
    analysisRequired: true,
    facts: [
      {
        field: 'end-diastolic-velocity',
        text: 'Test only',
        condition: 'Test only',
        evidence: [
          {
            source: 'synthetic',
            edition: '2022',
            locator: 'Test',
            role: 'review',
            state: 'candidate',
            rights: 'not-checked',
          },
        ],
      },
    ],
  };
  const signal: DraftSignal = {
    id: 'reverse-velocity',
    method: pw.id,
    title: 'Test',
    caption: 'Test',
    evidenceField: 'end-diastolic-velocity',
    status: 'draft',
    calibration: 'none',
    kind: 'spectral',
    bounds: [0, 0, 100, 100],
    baselineY: 40,
    traces: [
      {
        label: 'Forward',
        kind: 'envelope',
        points: [
          { x: 5, y: 40 },
          { x: 12, y: 15 },
          { x: 25, y: 40 },
        ],
      },
      {
        label: 'Reverse',
        kind: 'envelope',
        points: [
          { x: 25, y: 40 },
          { x: 32, y: 75 },
          { x: 45, y: 60 },
          { x: 59, y: 52 },
          { x: 60, y: 40 },
        ],
      },
      {
        label: 'Next',
        kind: 'envelope',
        points: [
          { x: 60, y: 40 },
          { x: 75, y: 15 },
          { x: 90, y: 40 },
        ],
      },
    ],
    labels: [],
    marks: [{ kind: 'linear', start: { x: 59, y: 40 }, end: { x: 59, y: 52 }, bar: 5 }],
  };
  it('marks only persistent late reversal, not early peak or forward flow', () => {
    expect(validateDraftSignals([signal], [pw])).toEqual([signal]);
    for (const point of [
      { x: 32, y: 75 },
      { x: 75, y: 15 },
      { x: 45, y: 60 },
    ]) {
      expect(() =>
        validateDraftSignals(
          [{ ...signal, marks: [{ kind: 'linear', start: { x: point.x, y: 40 }, end: point, bar: 5 }] }],
          [pw],
        ),
      ).toThrow();
    }
    const interrupted = {
      ...signal,
      traces: signal.traces.map((t, i) =>
        i === 1 ? { ...t, points: t.points.map((p, j) => (j === 2 ? { ...p, y: 40 } : p)) } : t,
      ),
    };
    const unbracketed = { ...signal, traces: signal.traces.slice(0, 2) };
    const isolated = { ...signal, traces: signal.traces.slice(1, 2) };
    for (const wrong of [interrupted, unbracketed, isolated])
      expect(() => validateDraftSignals([wrong], [pw])).toThrow();
    expect(() => validateDraftSignals([signal], [{ ...pw, technique: 'CW' }])).toThrow();
    expect(() =>
      validateDraftSignals([{ ...signal, marks: [{ kind: 'peak', point: { x: 32, y: 75 }, baselineY: 40 }] }], [pw]),
    ).toThrow();
  });
});
