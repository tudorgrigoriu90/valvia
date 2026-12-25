import { describe, it, expect } from 'vitest';
import type { ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import type { Intake } from './review-queue';
import type { ContentBundle } from '../content/types';
import type { DraftSignal } from './draft-signals';
import type { ReferenceOccurrence } from '../measurements/reference-join';
import type { DraftFigure } from './draft-figures';
import { projectRehearsal, verifyRehearsal, sealRehearsal } from './release-projection';
const baseline = '68002535444b2df8205bdc2f73bd185d99efc52d';
const frame = {
  id: '01A',
  view: '01',
  title: 'Synthetic',
  state: 'test',
  variant: 'Centred',
  collection: 'private collection',
  baseFrame: '01A',
  sourceSha256: 'private-master-hash',
  renderSha256: 'a'.repeat(64),
  asset: 'a'.repeat(64) + '.svg',
  viewBox: [0, 0, 100, 100] as const,
  anatomyReview: { status: 'approved' as const, date: '2026-12-24', revision: 'v4' as const },
  annotationReview: 'unreviewed' as const,
};
const manifest: ImagingManifest = {
  schemaVersion: 1,
  views: [{ id: '01', title: 'Synthetic', window: 'Parasternal', frames: [frame] }],
  counts: { views: 1, frames: 1, drawings: 1 },
  clinicalReview: 'private clinical note',
};
const id = 'lvedd-2d-plax-adult';
const method: ImagingMethodV2 = {
  schemaVersion: 2,
  id,
  title: 'Synthetic method',
  parameterIds: ['synthetic'],
  unmappedVariables: ['private authoring gap'],
  population: 'adult',
  exclusions: [],
  modality: 'Echo',
  route: 'TTE',
  technique: '2D',
  requiredFrames: [{ role: 'acquisition', alternatives: ['01A'] }],
  candidateViews: ['01'],
  analysisRequired: false,
  facts: [
    {
      field: 'candidate',
      text: 'Approved for local rehearsal only',
      condition: 'private condition',
      evidence: [
        {
          source: 'synthetic-source',
          edition: '2025',
          locator: 'Test',
          role: 'review',
          state: 'candidate',
          rights: 'not-checked',
        },
      ],
    },
    {
      field: 'held',
      text: 'private withheld wording',
      condition: 'private',
      evidence: [
        { source: 'synthetic-source', edition: '2025', locator: 'Test', role: 'review', state: 'held', rights: 'held' },
      ],
    },
  ],
  candidates: [],
  holds: [{ field: 'geometry', reason: 'private note', owner: 'echo-sme', nextAction: 'private' }],
  lifecycle: 'held',
  origin: 'handoff',
};
const figure: DraftFigure = {
  id: 'synthetic-figure',
  method: id,
  frame: '01A',
  renderSha256: frame.renderSha256,
  title: 'Synthetic figure',
  caption: 'Test only',
  evidenceField: 'candidate',
  mark: { kind: 'linear', start: { x: 10, y: 15 }, end: { x: 40, y: 20 }, bar: 5 },
  status: 'draft',
};
const bundle = {
  sources: new Map([
    [
      'synthetic-source',
      {
        id: 'synthetic-source',
        title: 'Source title',
        year: 2025,
        status: 'current',
        url: 'https://example.test/guide',
      },
    ],
  ]),
} as unknown as ContentBundle;
const intake = {
  methods: [method],
  draftFigures: [{ ...figure, privateNote: 'not for package' }],
  viewHolds: [],
  inventory: { occurrenceDetails: [], linkedOccurrenceKeys: [], parameters: [], manualMappings: [] },
  draftSignals: [],
  privateReviewer: 'not for package',
} as unknown as Intake;
describe('sanitized standalone local rehearsal projection', () => {
  it('includes exact visible candidate content but not private master metadata, queue, held field or extra properties', () => {
    const { sealed, withheld } = projectRehearsal(manifest, intake, bundle, [id], baseline);
    expect(withheld).toEqual([]);
    expect(sealed.payload.methods).toHaveLength(1);
    expect(sealed.payload.methods[0]?.fields.map((f) => f.key)).toEqual(['candidate']);
    expect(sealed.payload.methods[0]?.figures).toEqual([figure]);
    const bytes = JSON.stringify(sealed);
    for (const token of [
      'privateNote',
      'privateReviewer',
      'private-master-hash',
      'private clinical note',
      'private withheld wording',
      'private authoring gap',
      'echo-sme',
      'private condition',
    ])
      expect(bytes).not.toContain(token);
    expect(verifyRehearsal(sealed)).toEqual(sealed);
  });
  it('withholds a method with stale artwork, absent required group, unresolved source or missing analysis', () => {
    for (const candidate of [
      { ...intake, draftFigures: [{ ...figure, renderSha256: 'stale' }] },
      {
        ...intake,
        methods: [{ ...method, requiredFrames: [{ role: 'acquisition', alternatives: ['01B'] as [string] }] }],
      },
      { ...intake, methods: [{ ...method, analysisRequired: true }] },
      {
        ...intake,
        methods: [
          {
            ...method,
            facts: [{ ...method.facts[0], evidence: [{ ...method.facts[0]?.evidence[0], rights: 'held' }] }],
          },
        ],
      },
    ]) {
      const { sealed, withheld } = projectRehearsal(manifest, candidate as Intake, bundle, [id], baseline);
      expect(sealed.payload.methods).toHaveLength(0);
      expect(withheld).toHaveLength(1);
    }
  });
  it('rejects unauthorized selection and tampered seal; a local rehearsal is never a public release', () => {
    expect(() => projectRehearsal(manifest, intake, bundle, ['unlisted'], baseline)).toThrow();
    expect(() => projectRehearsal(manifest, intake, bundle, [id, id], baseline)).toThrow();
    const { sealed } = projectRehearsal(manifest, intake, bundle, [id], baseline);
    expect(() => verifyRehearsal({ ...sealed, payload: { ...sealed.payload, baseline: 'changed' } })).toThrow();
    const wrong = sealRehearsal({ ...sealed.payload, mode: 'published' } as never);
    expect(() => verifyRehearsal(wrong)).toThrow();
  });
});

it('copies each original geometry primitive explicitly and strips nested non-rendering data', () => {
  const p = { x: 10, y: 15 },
    q = { x: 40, y: 20 },
    points = [p, q, { x: 50, y: 45 }];
  const marks: DraftFigure['mark'][] = [
    { kind: 'linear', start: p, end: q, bar: 5 },
    { kind: 'colour-width', start: p, end: q, bar: 5 },
    { kind: 'pw', start: p, end: q, focus: p, gate: 3, bar: 5 },
    { kind: 'tdi', start: p, end: q, focus: p, gate: 3, bar: 5 },
    { kind: 'contour', points },
    { kind: 'vti', points },
    { kind: 'peak', point: p, baselineY: 50 },
    { kind: 'cw', start: p, end: q, focus: p, radius: 5 },
    { kind: 'mmode', start: p, end: q, spanX: 75 },
    { kind: 'time-interval', start: p, end: q, spanY: 60 },
    { kind: 'deceleration', start: p, fit: q, baselineY: 50 },
    { kind: 'pisa', start: p, end: q, shell: points },
    { kind: 'strain', points, point: p, baselineY: 50 },
    { kind: 'segment', points, label: 'Synthetic' },
    { kind: 'axis-pair', start: p, end: q, otherStart: p, otherEnd: q, bar: 5 },
    { kind: 'mmode-cursor', start: p, end: q },
  ];
  const figures = marks.map((mark, i) => ({
    ...figure,
    id: 'synthetic-' + String(i),
    mark: { ...mark, privateNote: 'excluded' },
  }));
  const signal: DraftSignal = {
    id: 'synthetic-signal',
    method: id,
    title: 'Synthetic',
    caption: 'Test',
    evidenceField: 'candidate',
    status: 'draft',
    calibration: 'none',
    kind: 'spectral',
    bounds: [0, 0, 100, 100],
    baselineY: 50,
    traces: [{ kind: 'envelope', label: 'Synthetic', points }],
    labels: [{ point: p, text: 'Test' }],
    marks: [{ kind: 'peak', point: p, baselineY: 50 }],
  };
  const prepared = {
    ...intake,
    methods: [{ ...method, analysisRequired: true }],
    draftFigures: figures,
    draftSignals: [{ ...signal, privateNote: 'excluded' }],
  };
  const { sealed } = projectRehearsal(manifest, prepared, bundle, [id], baseline);
  const record = sealed.payload.methods[0];
  expect(record?.figures.map((f) => f.mark)).toEqual(marks);
  expect(record?.signals).toEqual([signal]);
  expect(JSON.stringify(sealed)).not.toContain('privateNote');
});
it('only carries an exact pre-existing reviewed reference binding, without widening source, age, modality, row or path', () => {
  const occurrence: ReferenceOccurrence = {
    key: 'test/block/row',
    topic: 'test',
    block: 'block',
    anchor: 'row',
    path: 'test/topic/',
    title: 'Test',
    heading: 'Synthetic row',
    parameter: 'synthetic',
    label: 'Test',
    ages: ['adult'],
    modalities: ['Echo'],
    techniques: ['TTE'],
    sources: ['synthetic-source'],
    labelled: true,
    reviewed: true,
  };
  const binding = {
    occurrence: occurrence.key,
    source: 'synthetic-source',
    edition: '2025',
    parameter: 'synthetic',
    population: 'adult' as const,
    technique: '2D' as const,
    returnAnchor: 'row',
  };
  const project = (row: ReferenceOccurrence, linked = true, edge = binding) =>
    projectRehearsal(
      manifest,
      {
        ...intake,
        methods: [{ ...method, candidates: [edge] }],
        inventory: { ...intake.inventory, occurrenceDetails: [row], linkedOccurrenceKeys: linked ? [row.key] : [] },
      },
      bundle,
      [id],
      baseline,
    ).sealed.payload.methods[0]?.references;
  expect(project(occurrence)).toEqual([
    {
      key: occurrence.key,
      path: occurrence.path,
      anchor: 'row',
      label: 'Test',
      title: 'Test',
      heading: 'Synthetic row',
    },
  ]);
  for (const row of [
    { ...occurrence, labelled: false },
    { ...occurrence, reviewed: false },
    { ...occurrence, anchor: 'other' },
    { ...occurrence, parameter: 'other' },
    { ...occurrence, ages: ['adult', 'paediatric'] },
    { ...occurrence, ages: ['paediatric'] },
    { ...occurrence, modalities: ['CMR'] },
    { ...occurrence, modalities: ['Echo', 'CT'] },
    { ...occurrence, techniques: ['unspecified'] },
    { ...occurrence, techniques: ['TTE', 'TEE'] },
    { ...occurrence, sources: ['other'] },
    { ...occurrence, sources: ['synthetic-source', 'other'] },
    { ...occurrence, path: 'https://example.test/' },
  ])
    expect(project(row)).toEqual([]);
  expect(project(occurrence, false)).toEqual([]);
  expect(project(occurrence, true, { ...binding, edition: 'other' })).toEqual([]);
});

describe('paired candidate rehearsal obligations', () => {
  const ratioId = 'rv-lv-basal-diameter-adult';
  const frame09 = { ...frame, id: '09A', view: '09', baseFrame: '09A' };
  const manifest09: ImagingManifest = {
    ...manifest,
    views: [{ id: '09', title: 'Synthetic apical', window: 'Apical', frames: [frame09] }],
  };
  const firstFact = method.facts[0];
  if (!firstFact) throw new Error('Missing synthetic evidence fixture');
  const ratioMethod: ImagingMethodV2 = {
    ...method,
    id: ratioId,
    candidateViews: ['09'],
    requiredFrames: [{ role: 'end-diastole', alternatives: ['09A'] }],
    facts: ['rv-basal', 'lv-basal', 'ratio', 'limits'].map((field) => ({ ...firstFact, field })),
  };
  const pair: DraftFigure[] = [
    { ...figure, id: 'rv-lv-rv-basal-09a', method: ratioId, frame: '09A', evidenceField: 'rv-basal' },
    { ...figure, id: 'rv-lv-lv-basal-09a', method: ratioId, frame: '09A', evidenceField: 'lv-basal' },
  ];
  it('requires both independently sourced same-frame spans and all context fields', () => {
    const full = { ...intake, methods: [ratioMethod], draftFigures: pair };
    expect(projectRehearsal(manifest09, full, bundle, [ratioId], baseline).sealed.payload.methods).toHaveLength(1);
    for (const candidate of [
      { ...full, draftFigures: pair.slice(0, 1) },
      { ...full, draftFigures: [pair[0], { ...pair[1], evidenceField: 'rv-basal' }] },
      { ...full, methods: [{ ...ratioMethod, facts: ratioMethod.facts.filter((f) => f.field !== 'limits') }] },
      { ...full, draftFigures: [...pair, pair[0]] },
    ]) {
      const result = projectRehearsal(manifest09, candidate as Intake, bundle, [ratioId], baseline);
      expect(result.sealed.payload.methods).toHaveLength(0);
      expect(result.withheld.map((x) => x.id)).toEqual([ratioId]);
    }
  });
  it('does not silently expand the allowlist to incomplete PW acquisition', () => {
    expect(() => projectRehearsal(manifest09, intake, bundle, ['rvot-pw-adult'], baseline)).toThrow(
      'Unexpected rehearsal selection',
    );
  });
});
