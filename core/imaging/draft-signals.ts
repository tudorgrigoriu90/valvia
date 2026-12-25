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
  traces: { points: Point[]; label: string; kind: 'envelope' | 'ecg' | 'motion' | 'deformation' }[];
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
        // The PR end-diastolic sample is a timed velocity, not necessarily the envelope peak.
        // Use the last nonzero sample immediately before the end of the depicted diastolic signal.
        if (
          s.kind !== 'spectral' ||
          s.method !== 'native-pr-cw-adult' ||
          s.evidenceField !== 'end-diastolic-velocity' ||
          mark.start.y !== s.baselineY ||
          mark.start.x !== mark.end.x ||
          mark.end.y === s.baselineY ||
          !applicable.some((t) => equal(t.points.at(-2), mark.end))
        )
          throw new Error('End-diastolic velocity must be bound to the last nonzero PR sample, not the peak');
      } else if (mark.kind === 'time-interval') {
        const pht =
          (s.method === 'native-ar-cw-adult' || s.method === 'rheumatic-ms-cw-adult') && s.evidenceField === 'pht';
        const acceleration =
          (s.method === 'prosthetic-av-cw-adult' || s.method === 'rvot-pw-adult') && s.evidenceField === 'timing';
        if (s.kind !== 'spectral') throw new Error('Timing requires a spectral envelope');
        if (pht) {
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
