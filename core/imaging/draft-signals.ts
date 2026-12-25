/** Original, deliberately uncalibrated educational diagrams. No clinical recording or measurement values. */
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import type { ViewBox } from './artwork';
import { drawing, type Mark, type Point } from './geometry';

export interface DraftSignal {
  id: string;
  method: string;
  title: string;
  caption: string;
  evidenceField: string;
  status: 'draft';
  calibration: 'none';
  kind: 'spectral' | 'mmode' | 'deformation';
  strainPhase?: { reference: 'end-diastole' | 'qrs'; event: 'aortic-closure'; x: number };
  bounds: ViewBox;
  baselineY?: number;
  traces: {
    points: Point[];
    label: string;
    kind: 'envelope' | 'ecg' | 'motion' | 'deformation';
    timingRole?:
      | 'aortic-ejection'
      | 'aortic-closure-click'
      | 'mitral-e'
      | 'tricuspid-a-prime'
      | 'tricuspid-s-prime'
      | 'tricuspid-e-prime';
  }[];
  labels: { point: Point; text: string }[];
  marks: Mark[];
}

/** First descending half-pressure crossing on a single idealized velocity-envelope segment.
 * These are diagram coordinates only, not a clinical algorithm or pixel measurement. */
export function halfPressurePoint(points: readonly Point[], peak: Point, baselineY: number): Point | undefined {
  const i = points.findIndex((p) => p.x === peak.x && p.y === peak.y);
  const amplitude = peak.y - baselineY;
  if (i < 0 || !amplitude || !Number.isFinite(amplitude)) return undefined;
  const target = baselineY + amplitude / Math.SQRT2;
  let slope: number | undefined;
  for (let j = i + 1; j < points.length; j++) {
    const a = points[j - 1],
      b = points[j];
    if (!a || !b || b.x <= a.x || (b.y - a.y) / amplitude >= 0 || (b.y - baselineY) / amplitude < 0) return undefined;
    const segmentSlope = (b.y - a.y) / (b.x - a.x);
    if (slope !== undefined && Math.abs(segmentSlope - slope) > 1e-8) return undefined;
    slope = segmentSlope;
    if (Math.abs(b.y - baselineY) <= Math.abs(target - baselineY))
      return { x: a.x + ((target - a.y) / (b.y - a.y)) * (b.x - a.x), y: target };
  }
  return undefined;
}

export function validateDraftSignals(input: unknown, methods: readonly ImagingMethodV2[]): DraftSignal[] {
  if (!Array.isArray(input)) throw new Error('Invalid candidate signal list');
  const ids = new Set<string>();
  for (const value of input as unknown[]) {
    if (!value || typeof value !== 'object') throw new Error('Invalid candidate signal record');
    if (!('bounds' in value) || !Array.isArray(value.bounds) || value.bounds.length !== 4)
      throw new Error('Invalid candidate signal bounds');
    const s = value as Partial<DraftSignal>;
    const method = methods.find((m) => m.id === s.method);
    if (
      !s.id ||
      !/^[a-z0-9-]+$/.test(s.id) ||
      ids.has(s.id) ||
      s.status !== 'draft' ||
      s.calibration !== 'none' ||
      !method?.analysisRequired ||
      !s.title?.trim() ||
      !s.caption?.trim() ||
      !method.facts.some((f) => f.field === s.evidenceField && f.evidence.some((e) => e.state === 'candidate')) ||
      !s.bounds?.every(Number.isFinite) ||
      s.bounds[2] <= 0 ||
      s.bounds[3] <= 0 ||
      !Array.isArray(s.traces) ||
      !s.traces.length ||
      !Array.isArray(s.labels) ||
      !Array.isArray(s.marks) ||
      !s.marks.length ||
      (s.kind !== 'spectral' && s.kind !== 'mmode' && s.kind !== 'deformation')
    )
      throw new Error('Invalid candidate signal: ' + String(s.id));
    const [x, y, w, h] = s.bounds;
    const contains = (p: Point) =>
      Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
    if (
      s.kind !== 'mmode' &&
      (s.baselineY === undefined || !Number.isFinite(s.baselineY) || s.baselineY <= y || s.baselineY >= y + h)
    )
      throw new Error('Spectral or deformation diagram needs an explicit zero baseline');
    if (s.kind === 'mmode' && s.baselineY !== undefined)
      throw new Error('M-mode depth is not a spectral zero baseline');
    const applicable = s.traces.filter(
      (t) => t.kind === (s.kind === 'spectral' ? 'envelope' : s.kind === 'deformation' ? 'deformation' : 'motion'),
    );
    if (s.kind !== 'deformation' && s.strainPhase !== undefined)
      throw new Error('Strain timing is not a Doppler or depth measure');
    if (
      s.kind === 'deformation' &&
      (method.technique !== 'strain' ||
        s.traces.length !== 1 ||
        applicable.length !== 1 ||
        s.marks.length !== 1 ||
        s.marks[0]?.kind !== 'strain' ||
        s.strainPhase?.event !== 'aortic-closure' ||
        !Number.isFinite(s.strainPhase.x) ||
        s.evidenceField !== 'timing')
    )
      throw new Error('Invalid source-specific deformation diagram');
    if (!applicable.length) throw new Error('Missing analysis trace');
    for (const t of s.traces) {
      if (
        !t.label ||
        t.points.length < 2 ||
        !t.points.every(contains) ||
        t.points.some((p, i) => i > 0 && p.x < (t.points[i - 1]?.x ?? p.x))
      )
        throw new Error('Invalid trace coordinates');
      if (
        t.kind === 'deformation' &&
        (s.kind !== 'deformation' ||
          t.points[0]?.y !== s.baselineY ||
          t.points.at(-1)?.y !== s.baselineY ||
          t.points.some((p, i) => i > 0 && p.x <= (t.points[i - 1]?.x ?? p.x)))
      )
        throw new Error('A deformation schematic must depict one ordered cycle from its reference zero');
      if (t.kind === 'envelope' && (t.points[0]?.y !== s.baselineY || t.points.at(-1)?.y !== s.baselineY))
        throw new Error('Envelope endpoints must meet zero baseline');
    }
    if (s.labels.some((l) => !l.text.trim() || !contains(l.point))) throw new Error('Invalid signal label');
    const equal = (p: Point | undefined, q: Point | undefined) => !!p && !!q && p.x === q.x && p.y === q.y;
    const containsPoint = (points: Point[], p: Point) => points.some((q) => equal(p, q));
    const baseline = s.baselineY ?? 0;
    const isPeak = (points: Point[], p: Point) =>
      containsPoint(points, p) && points.every((q) => Math.abs(q.y - baseline) <= Math.abs(p.y - baseline));
    const ivrt = s.method === 'lv-ivrt-cw-adult' && s.evidenceField === 'timing';
    const mpi = s.method === 'rv-mpi-tdi-adult' && s.evidenceField === 'timing';
    const tagged = (role: DraftSignal['traces'][number]['timingRole']) =>
      applicable.find((t) => t.timingRole === role)?.points;
    const aortic = tagged('aortic-ejection'),
      click = tagged('aortic-closure-click'),
      mitralE = tagged('mitral-e');
    const aPrime = tagged('tricuspid-a-prime'),
      sPrime = tagged('tricuspid-s-prime'),
      ePrime = tagged('tricuspid-e-prime');
    const first = (t: Point[] | undefined) => t?.[0];
    const last = (t: Point[] | undefined) => t?.at(-1);
    const ordered = (a: Point | undefined, b: Point | undefined) => !!a && !!b && a.x < b.x;
    const polarity = (t: Point[] | undefined, positive: boolean) =>
      !!t &&
      t.some((p) => (positive ? p.y < baseline : p.y > baseline)) &&
      t.every((p) => (positive ? p.y <= baseline : p.y >= baseline));
    if (!ivrt && !mpi && s.traces.some((t) => t.timingRole !== undefined))
      throw new Error('Timing roles require the exact composite method');
    if (ivrt || mpi) {
      if (
        s.kind !== 'spectral' ||
        s.traces.length !== 3 ||
        applicable.length !== 3 ||
        s.marks.some((m) => m.kind !== 'time-interval')
      )
        throw new Error('Composite timing requires the exact source-specific waveforms');
      if (
        ivrt &&
        (method.technique !== 'CW' ||
          s.marks.length !== 1 ||
          !aortic ||
          !click ||
          !mitralE ||
          !polarity(aortic, false) ||
          !polarity(mitralE, true) ||
          click.length !== 3 ||
          !ordered(first(click), click[1]) ||
          !ordered(click[1], last(click)) ||
          click[1]?.y === baseline ||
          !ordered(last(aortic), click[1]) ||
          !ordered(last(click), first(mitralE)))
      )
        throw new Error('IVRT requires identified aortic closure click after ejection and before mitral E onset');
      if (
        mpi &&
        (method.technique !== 'TDI' ||
          s.marks.length !== 2 ||
          !polarity(aPrime, false) ||
          !polarity(sPrime, true) ||
          !polarity(ePrime, false) ||
          !ordered(last(aPrime), first(sPrime)) ||
          !ordered(last(sPrime), first(ePrime)))
      )
        throw new Error(
          'TDI MPI requires the ordered preceding a prime, systolic S prime, and following e prime in one cycle',
        );
    }
    if (
      ['native-pr-cw-adult', 'native-ar-descending-pw-adult'].includes(s.method ?? '') &&
      s.evidenceField === 'end-diastolic-velocity' &&
      (s.marks.length !== 1 || s.marks[0]?.kind !== 'linear')
    )
      throw new Error('A timed end-diastolic velocity requires a single vertical sample mark');
    for (const mark of s.marks) {
      drawing(mark, s.bounds);
      if (mark.kind === 'peak' || mark.kind === 'deceleration') {
        const point = mark.kind === 'peak' ? mark.point : mark.start;
        if (
          s.kind !== 'spectral' ||
          mark.baselineY !== s.baselineY ||
          !applicable.some(
            (t) =>
              isPeak(t.points, point) &&
              (mark.kind !== 'deceleration' ||
                (containsPoint(t.points, mark.fit) &&
                  mark.fit.x > mark.start.x &&
                  Math.abs(mark.fit.y - baseline) < Math.abs(mark.start.y - baseline))),
          )
        )
          throw new Error('Velocity mark is not trace-bound to a modal peak');
      } else if (mark.kind === 'vti') {
        if (
          s.kind !== 'spectral' ||
          !applicable.some(
            (t) => t.points.length === mark.points.length && t.points.every((p, i) => equal(p, mark.points[i])),
          )
        )
          throw new Error('VTI must trace one complete envelope');
      } else if (mark.kind === 'linear') {
        // A timed late velocity is distinct from the peak. The descending-aortic
        // schematic must mark the reverse envelope, with forward flow bracketing
        // the represented diastolic interval; a PR trace uses its own convention.
        const pr = s.method === 'native-pr-cw-adult' && method.technique === 'CW';
        const descending = s.method === 'native-ar-descending-pw-adult' && method.technique === 'PW';
        if (
          s.kind !== 'spectral' ||
          (!pr && !descending) ||
          s.evidenceField !== 'end-diastolic-velocity' ||
          mark.start.y !== s.baselineY ||
          mark.start.x !== mark.end.x ||
          mark.end.y === s.baselineY ||
          !applicable.some((t) => equal(t.points.at(-2), mark.end))
        )
          throw new Error('End-diastolic velocity must be bound to the final nonzero sample, not the peak');
        if (descending) {
          const forward = applicable[0]?.points;
          const reverse = applicable[1]?.points;
          const next = applicable[2]?.points;
          if (
            applicable.length !== 3 ||
            s.traces.length !== 3 ||
            s.marks.length !== 1 ||
            !polarity(forward, true) ||
            !polarity(reverse, false) ||
            !polarity(next, true) ||
            !equal(last(forward), first(reverse)) ||
            !equal(last(reverse), first(next)) ||
            !equal(reverse?.at(-2), mark.end) ||
            reverse?.slice(1, -1).some((p) => p.y <= baseline)
          )
            throw new Error(
              'Descending-aortic end-diastolic reversal must belong to continuous reverse flow between consecutive forward envelopes',
            );
        }
      } else if (mark.kind === 'time-interval') {
        const pht =
          (s.method === 'native-ar-cw-adult' || s.method === 'rheumatic-ms-cw-adult') && s.evidenceField === 'pht';
        const acceleration =
          (s.method === 'prosthetic-av-cw-adult' || s.method === 'rvot-pw-adult') && s.evidenceField === 'timing';
        if (s.kind !== 'spectral') throw new Error('Timing requires a spectral envelope');
        if (ivrt) {
          if (!equal(click?.[1], mark.start) || !equal(first(mitralE), mark.end))
            throw new Error('IVRT must start at the closing click and end at mitral E onset');
        } else if (mpi) {
          if (
            !(equal(last(aPrime), mark.start) && equal(first(ePrime), mark.end)) &&
            !(equal(first(sPrime), mark.start) && equal(last(sPrime), mark.end))
          )
            throw new Error('TDI MPI must use the exact TCO or systolic tissue envelope interval');
        } else if (pht) {
          if (
            !applicable.some((t) => {
              const crossing = halfPressurePoint(t.points, mark.start, baseline);
              return (
                isPeak(t.points, mark.start) &&
                crossing &&
                Math.abs(crossing.x - mark.end.x) < 1e-6 &&
                Math.abs(crossing.y - mark.end.y) < 1e-6
              );
            })
          )
            throw new Error('Pressure half-time must use the half-pressure crossing, not half velocity');
        } else if (acceleration && mark.end.y !== baseline) {
          if (
            !applicable.some(
              (t) => equal(t.points[0], mark.start) && isPeak(t.points, mark.end) && mark.end.x > mark.start.x,
            )
          )
            throw new Error('Acceleration time must run from onset to the same envelope peak');
        } else if (
          mark.start.y !== baseline ||
          mark.end.y !== baseline ||
          !applicable.some((t) => equal(t.points[0], mark.start) && equal(t.points.at(-1), mark.end))
        )
          throw new Error('Timing endpoints must bound the same envelope on the baseline');
      } else if (mark.kind === 'strain') {
        const lv = s.method === 'lv-gls-ste-adult' && s.strainPhase?.reference === 'end-diastole';
        const la = s.method === 'la-strain-rr-adult' && s.strainPhase?.reference === 'qrs';
        if (
          s.kind !== 'deformation' ||
          (!lv && !la) ||
          mark.baselineY !== baseline ||
          mark.point.x !== s.strainPhase?.x ||
          (lv ? mark.point.y <= baseline : mark.point.y >= baseline) ||
          !applicable.some(
            (t) =>
              containsPoint(t.points, mark.point) &&
              t.points.length === mark.points.length &&
              t.points.every((p, i) => equal(p, mark.points[i])) &&
              (lv || t.points.every((p) => p.y >= mark.point.y)),
          )
        )
          throw new Error('Deformation mark must use the exact signed trace and source-specific timing');
      } else if (mark.kind === 'mmode') {
        if (
          s.kind !== 'mmode' ||
          !applicable.some(
            (t) =>
              containsPoint(t.points, mark.start) &&
              containsPoint(t.points, mark.end) &&
              mark.start.x < mark.end.x &&
              t.points.every((p) => p.y <= mark.start.y && p.y >= mark.end.y),
          )
        )
          throw new Error('Excursion must follow the motion trace from diastolic to systolic depth');
      } else throw new Error('Unsupported mark on an analysis diagram');
    }
    if (s.method === 'pv-forward-sff-adult' && s.evidenceField === 'sff') {
      const positive = applicable.filter((t) => polarity(t.points, true));
      const negative = applicable.filter((t) => polarity(t.points, false));
      const traces = s.marks.filter((m): m is Extract<Mark, { kind: 'contour' | 'vti' }> => m.kind === 'vti');
      if (
        s.kind !== 'spectral' ||
        method.technique !== 'PW' ||
        applicable.length !== 3 ||
        positive.length !== 2 ||
        negative.length !== 1 ||
        traces.length !== 2 ||
        s.marks.length !== 2 ||
        !ordered(last(positive[0]?.points), first(positive[1]?.points)) ||
        !ordered(last(positive[1]?.points), first(negative[0]?.points)) ||
        !positive.every((t) =>
          traces.some((m) => m.points.length === t.points.length && t.points.every((p, i) => equal(p, m.points[i]))),
        )
      )
        throw new Error(
          'Systolic filling fraction requires both complete forward envelopes and excludes atrial reversal',
        );
    }
    if (s.method === 'mitral-e-a-adult' && s.evidenceField === 'a-duration') {
      const mark = s.marks[0],
        e = applicable[0]?.points,
        a = applicable[1]?.points;
      if (
        s.kind !== 'spectral' ||
        method.technique !== 'PW' ||
        applicable.length !== 2 ||
        s.marks.length !== 1 ||
        mark?.kind !== 'time-interval' ||
        !polarity(e, true) ||
        !polarity(a, true) ||
        !ordered(last(e), first(a)) ||
        !equal(first(a), mark.start) ||
        !equal(last(a), mark.end)
      )
        throw new Error('A duration requires the discrete late filling envelope, not early filling');
    }
    if (mpi) {
      const intervals = s.marks.filter((m) => m.kind === 'time-interval');
      if (
        !intervals.some((m) => equal(last(aPrime), m.start) && equal(first(ePrime), m.end)) ||
        !intervals.some((m) => equal(first(sPrime), m.start) && equal(last(sPrime), m.end))
      )
        throw new Error('TDI MPI must show both closure-opening and ejection intervals of one beat');
    }
    if (s.method === 'rv-s-prime-tdi-adult' && s.evidenceField === 'velocity') {
      const mark = s.marks[0];
      if (
        s.kind !== 'spectral' ||
        method.technique !== 'TDI' ||
        s.marks.length !== 1 ||
        mark?.kind !== 'peak' ||
        mark.point.y >= baseline
      )
        throw new Error('S prime must identify the positive systolic tissue peak, not a diastolic wave');
    }
    if (s.method === 'rvot-pw-adult' && s.evidenceField === 'ejection-time') {
      const mark = s.marks[0],
        flow = applicable[0]?.points;
      if (
        s.kind !== 'spectral' ||
        method.technique !== 'PW' ||
        applicable.length !== 1 ||
        s.marks.length !== 1 ||
        mark?.kind !== 'time-interval' ||
        !polarity(flow, false) ||
        !equal(first(flow), mark.start) ||
        !equal(last(flow), mark.end)
      )
        throw new Error('RVOT ejection time requires the full forward envelope from onset to cessation');
    }
    if (s.method === 'tricuspid-inflow-pw-adult' && s.evidenceField === 'analysis') {
      const e = applicable[0]?.points,
        a = applicable[1]?.points;
      const peaks = s.marks.filter((m) => m.kind === 'peak');
      if (
        s.kind !== 'spectral' ||
        method.technique !== 'PW' ||
        applicable.length !== 2 ||
        !e ||
        !a ||
        !polarity(e, true) ||
        !polarity(a, true) ||
        !ordered(last(e), first(a)) ||
        s.marks.length !== 2 ||
        peaks.length !== 2 ||
        !peaks.some((m) => isPeak(e, m.point)) ||
        !peaks.some((m) => isPeak(a, m.point))
      )
        throw new Error('Native tricuspid E and A require distinct ordered filling peaks');
    }
    if (s.method === 'rvot-pw-adult' && s.evidenceField === 'timing') {
      const mark = s.marks[0];
      if (s.marks.length !== 1 || mark?.kind !== 'time-interval' || mark.end.y === baseline)
        throw new Error('RVOT acceleration time must end at the same PW envelope peak');
    }
    if (s.method === 'prosthetic-av-cw-adult' && s.evidenceField === 'timing') {
      const intervals = s.marks.filter((m) => m.kind === 'time-interval');
      const acceleration = intervals.find((m) => m.end.y !== baseline);
      const ejection = intervals.find((m) => m.end.y === baseline);
      if (
        s.marks.length !== 2 ||
        !acceleration ||
        !ejection ||
        !applicable.some(
          (t) =>
            equal(t.points[0], acceleration.start) &&
            equal(t.points[0], ejection.start) &&
            isPeak(t.points, acceleration.end) &&
            equal(t.points.at(-1), ejection.end),
        )
      )
        throw new Error('Acceleration and ejection time must refer to the same complete envelope');
    }
    ids.add(s.id);
  }
  return input as DraftSignal[];
}
