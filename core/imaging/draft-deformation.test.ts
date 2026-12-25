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
