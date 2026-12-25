import { describe, expect, it } from 'vitest';
import { validateDraftSignals, type DraftSignal } from './draft-signals';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';

const p = (x: number, y: number) => ({ x, y });
const method = (id: string): ImagingMethodV2 => ({
  schemaVersion: 2,
  id,
  title: 'Synthetic test',
  parameterIds: [],
  unmappedVariables: [],
  population: 'adult',
  exclusions: [],
  modality: 'Echo',
  route: 'TTE',
  technique: 'strain',
  requiredFrames: [],
  candidateViews: [],
  analysisRequired: true,
  facts: [
    {
      field: 'timing',
      condition: 'Test only',
      text: 'Synthetic timing',
      evidence: [
        { source: 'test', edition: '2025', locator: 'test', role: 'review', state: 'candidate', rights: 'not-checked' },
      ],
    },
  ],
  candidates: [],
  holds: [{ field: 'cine', reason: 'test', owner: 'echo-sme', nextAction: 'test' }],
  lifecycle: 'held',
  origin: 'authoring',
});
const base = (la: boolean): DraftSignal => {
  const points = [p(10, 50), p(30, la ? 30 : 70), p(50, la ? 10 : 80), p(60, la ? 25 : 90), p(90, 50)];
  return {
    id: 'synthetic',
    method: la ? 'la-strain-rr-adult' : 'lv-gls-ste-adult',
    title: 'Synthetic',
    caption: 'Test only',
    evidenceField: 'timing',
    calibration: 'none',
    status: 'draft',
    kind: 'deformation',
    bounds: [0, 0, 100, 100],
    baselineY: 50,
    strainPhase: { reference: la ? 'qrs' : 'end-diastole', event: 'aortic-closure', x: 50 },
    traces: [{ points, label: 'Synthetic deformation', kind: 'deformation' }],
    labels: [],
    marks: [{ kind: 'strain', points, point: p(50, la ? 10 : 80), baselineY: 50 }],
  };
};
describe('uncalibrated deformation diagrams', () => {
  it('uses the aortic closure LV sample, not the later more negative point', () => {
    const s = base(false);
    expect(validateDraftSignals([s], [method(s.method)])).toEqual([s]);
    const mark = s.marks[0];
    if (mark?.kind !== 'strain') throw Error('fixture');
    expect(() =>
      validateDraftSignals([{ ...s, marks: [{ ...mark, point: p(60, 90) }] }], [method(s.method)]),
    ).toThrow();
  });
  it('uses the positive QRS-referenced reservoir peak, not another phase or sign', () => {
    const s = base(true);
    expect(validateDraftSignals([s], [method(s.method)])).toEqual([s]);
    const mark = s.marks[0];
    if (mark?.kind !== 'strain') throw Error('fixture');
    expect(() =>
      validateDraftSignals([{ ...s, marks: [{ ...mark, point: p(50, 80) }] }], [method(s.method)]),
    ).toThrow();
    expect(() =>
      validateDraftSignals(
        [{ ...s, strainPhase: { reference: 'end-diastole', event: 'aortic-closure', x: 50 } }],
        [method(s.method)],
      ),
    ).toThrow();
  });
  it('rejects source-free, mismatched, non-ordered, fake Doppler or unreviewed RV timing diagrams', () => {
    const s = base(false);
    const m = method(s.method);
    for (const bad of [
      { ...s, strainPhase: undefined },
      { ...s, strainPhase: { ...s.strainPhase, x: 30 } },
      { ...s, kind: 'spectral' },
      { ...s, traces: [{ ...s.traces[0], kind: 'envelope' }] },
      { ...s, traces: [{ ...s.traces[0], points: [p(10, 50), p(60, 90), p(50, 80), p(90, 50)] }] },
      { ...s, baselineY: 40 },
      { ...s, evidenceField: 'geometry' },
      { ...s, method: 'rv-free-wall-ste-adult' },
    ])
      expect(() => validateDraftSignals([bad], [m, method('rv-free-wall-ste-adult')])).toThrow();
    expect(() => validateDraftSignals([s], [{ ...m, technique: 'CW' }])).toThrow();
  });
});
describe('right-heart source-specific Doppler marks', () => {
  const b = base(false);
  delete b.strainPhase;
  const pts = [p(10, 50), p(30, 75), p(45, 90), p(65, 75), p(90, 50)];
  const at: DraftSignal = {
    ...b,
    method: 'rvot-pw-adult',
    kind: 'spectral',
    traces: [{ points: pts, label: 'Synthetic PW', kind: 'envelope' }],
    marks: [{ kind: 'time-interval', start: p(10, 50), end: p(45, 90), spanY: 96 }],
  };
  it('rejects end-of-ejection or nonpeak RVOT acceleration time', () => {
    const m = { ...method(at.method), technique: 'PW' as const };
    expect(validateDraftSignals([at], [m])).toEqual([at]);
    for (const end of [p(90, 50), p(30, 75)]) {
      expect(() =>
        validateDraftSignals([{ ...at, marks: [{ kind: 'time-interval', start: p(10, 50), end, spanY: 96 }] }], [m]),
      ).toThrow();
    }
  });
  it('rejects marking negative diastolic tissue velocity as S prime', () => {
    const m = { ...method('rv-s-prime-tdi-adult'), technique: 'TDI' as const };
    const positive = [p(10, 50), p(20, 15), p(30, 50)];
    const negative = [p(40, 50), p(55, 80), p(70, 50)];
    const s: DraftSignal = {
      ...at,
      method: m.id,
      evidenceField: 'velocity',
      traces: [
        { label: 'S', kind: 'envelope', points: positive },
        { label: 'e', kind: 'envelope', points: negative },
      ],
      marks: [{ kind: 'peak', point: p(20, 15), baselineY: 50 }],
    };
    m.facts = m.facts.map((f) => ({ ...f, field: 'velocity' }));
    expect(validateDraftSignals([s], [m])).toEqual([s]);
    expect(() =>
      validateDraftSignals([{ ...s, marks: [{ kind: 'peak', point: p(55, 80), baselineY: 50 }] }], [m]),
    ).toThrow();
  });
});

describe('source-specific composite timing and forward-flow diagrams', () => {
  const b = base(false);
  delete b.strainPhase;
  const wave = (
    points: DraftSignal['traces'][number]['points'],
    timingRole?: DraftSignal['traces'][number]['timingRole'],
  ): DraftSignal['traces'][number] => ({
    points,
    label: 'Synthetic wave',
    kind: 'envelope',
    ...(timingRole === undefined ? {} : { timingRole }),
  });
  const interval = (
    start: ReturnType<typeof p>,
    end: ReturnType<typeof p>,
    spanY = 94,
  ): DraftSignal['marks'][number] => ({ kind: 'time-interval', start, end, spanY });
  const mk = (id: string, technique: ImagingMethodV2['technique'], field = 'timing') => {
    const m = method(id);
    m.technique = technique;
    m.facts = m.facts.map((f) => ({ ...f, field }));
    return m;
  };
  it('requires the true labelled click and onset, not ejection end or peak E, for IVRT', () => {
    const m = mk('lv-ivrt-cw-adult', 'CW');
    const traces = [
      wave([p(5, 50), p(15, 80), p(30, 50)], 'aortic-ejection'),
      wave([p(31, 50), p(35, 40), p(38, 50)], 'aortic-closure-click'),
      wave([p(55, 50), p(65, 20), p(80, 50)], 'mitral-e'),
    ];
    const s: DraftSignal = { ...b, method: m.id, kind: 'spectral', traces, marks: [interval(p(35, 40), p(55, 50))] };
    expect(validateDraftSignals([s], [m])).toEqual([s]);
    for (const bad of [
      { ...s, marks: [interval(p(30, 50), p(55, 50))] },
      { ...s, marks: [interval(p(35, 40), p(65, 20))] },
      { ...s, traces: [traces[0], traces[2]] },
      { ...s, traces: traces.map((t) => ({ ...t, timingRole: 'mitral-e' })) },
      { ...s, traces: [wave([p(5, 50), p(15, 20), p(30, 50)], 'aortic-ejection'), ...traces.slice(1)] },
      { ...s, traces: [traces[0], wave([p(31, 50), p(35, 50), p(38, 50)], 'aortic-closure-click'), traces[2]] },
      { ...s, traces: [traces[0], traces[1], wave([p(34, 50), p(65, 20), p(80, 50)], 'mitral-e')] },
    ])
      expect(() => validateDraftSignals([bad], [m])).toThrow();
    expect(() => validateDraftSignals([s], [{ ...m, technique: 'PW' }])).toThrow();
  });
  it('requires one ordered TDI cycle and both exact MPI intervals', () => {
    const m = mk('rv-mpi-tdi-adult', 'TDI');
    const traces = [
      wave([p(5, 50), p(15, 80), p(25, 50)], 'tricuspid-a-prime'),
      wave([p(35, 50), p(45, 20), p(55, 50)], 'tricuspid-s-prime'),
      wave([p(65, 50), p(75, 90), p(90, 50)], 'tricuspid-e-prime'),
    ];
    const tco = interval(p(25, 50), p(65, 50)),
      et = interval(p(35, 50), p(55, 50), 10);
    const s: DraftSignal = { ...b, method: m.id, kind: 'spectral', traces, marks: [tco, et] };
    expect(validateDraftSignals([s], [m])).toEqual([s]);
    for (const bad of [
      { ...s, marks: [tco] },
      { ...s, marks: [et, et] },
      { ...s, marks: [et, interval(p(5, 50), p(65, 50))] },
      { ...s, traces: [traces[0], wave([p(22, 50), p(45, 20), p(55, 50)], 'tricuspid-s-prime'), traces[2]] },
      { ...s, traces: [traces[0], traces[1], wave([p(65, 50), p(75, 20), p(90, 50)], 'tricuspid-e-prime')] },
    ])
      expect(() => validateDraftSignals([bad], [m])).toThrow();
    expect(() => validateDraftSignals([s], [{ ...m, technique: 'PW' }])).toThrow();
  });
  it('keeps SFF forward envelope integrals separate from atrial reversal and peak ratios', () => {
    const m = mk('pv-forward-sff-adult', 'PW', 'sff');
    const forward1 = [p(5, 50), p(10, 20), p(15, 30), p(20, 15), p(30, 50)];
    const forward2 = [p(40, 50), p(50, 20), p(60, 50)],
      negative = [p(70, 50), p(80, 80), p(90, 50)];
    const s: DraftSignal = {
      ...b,
      method: m.id,
      kind: 'spectral',
      evidenceField: 'sff',
      traces: [wave(forward1), wave(forward2), wave(negative)],
      marks: [
        { kind: 'vti', points: forward1 },
        { kind: 'vti', points: forward2 },
      ],
    };
    expect(validateDraftSignals([s], [m])).toEqual([s]);
    for (const marks of [
      [
        { kind: 'vti', points: forward1 },
        { kind: 'vti', points: negative },
      ],
      [
        { kind: 'vti', points: forward1 },
        { kind: 'vti', points: forward1 },
      ],
      [
        { kind: 'peak', point: p(20, 15), baselineY: 50 },
        { kind: 'peak', point: p(50, 20), baselineY: 50 },
      ],
    ])
      expect(() => validateDraftSignals([{ ...s, marks }], [m])).toThrow();
  });
  it('binds mitral A duration to the late discrete wave', () => {
    const m = mk('mitral-e-a-adult', 'PW', 'a-duration');
    const s: DraftSignal = {
      ...b,
      method: m.id,
      kind: 'spectral',
      evidenceField: 'a-duration',
      traces: [wave([p(5, 50), p(15, 20), p(30, 50)]), wave([p(50, 50), p(65, 30), p(80, 50)])],
      marks: [interval(p(50, 50), p(80, 50))],
    };
    expect(validateDraftSignals([s], [m])).toEqual([s]);
    expect(() => validateDraftSignals([{ ...s, marks: [interval(p(5, 50), p(30, 50))] }], [m])).toThrow();
    expect(() =>
      validateDraftSignals(
        [{ ...s, traces: [wave([p(5, 50), p(15, 20), p(55, 50)]), wave([p(50, 50), p(65, 30), p(80, 50)])] }],
        [m],
      ),
    ).toThrow();
  });
});
it('does not confuse RVOT ejection duration and native tricuspid E/A with peak-only or duplicate marks', () => {
  const b = base(false);
  delete b.strainPhase;
  const m = method('rvot-pw-adult');
  m.technique = 'PW';
  m.facts = m.facts.map((f) => ({ ...f, field: 'ejection-time' }));
  const flow = [p(10, 50), p(30, 75), p(40, 90), p(60, 75), p(80, 50)];
  const s: DraftSignal = {
    ...b,
    method: m.id,
    kind: 'spectral',
    evidenceField: 'ejection-time',
    traces: [{ kind: 'envelope', label: 'RVOT', points: flow }],
    marks: [{ kind: 'time-interval', start: p(10, 50), end: p(80, 50), spanY: 95 }],
  };
  expect(validateDraftSignals([s], [m])).toEqual([s]);
  expect(() =>
    validateDraftSignals([{ ...s, marks: [{ kind: 'peak', point: p(40, 90), baselineY: 50 }] }], [m]),
  ).toThrow();
  const t = method('tricuspid-inflow-pw-adult');
  t.technique = 'PW';
  t.facts = t.facts.map((f) => ({ ...f, field: 'analysis' }));
  const e = [p(5, 50), p(15, 20), p(30, 50)],
    a = [p(50, 50), p(65, 30), p(80, 50)];
  const r: DraftSignal = {
    ...b,
    method: t.id,
    kind: 'spectral',
    evidenceField: 'analysis',
    traces: [
      { kind: 'envelope', label: 'E', points: e },
      { kind: 'envelope', label: 'A', points: a },
    ],
    marks: [
      { kind: 'peak', point: p(15, 20), baselineY: 50 },
      { kind: 'peak', point: p(65, 30), baselineY: 50 },
    ],
  };
  expect(validateDraftSignals([r], [t])).toEqual([r]);
  expect(() =>
    validateDraftSignals(
      [
        {
          ...r,
          marks: [
            { kind: 'peak', point: p(15, 20), baselineY: 50 },
            { kind: 'peak', point: p(15, 20), baselineY: 50 },
          ],
        },
      ],
      [t],
    ),
  ).toThrow();
});
