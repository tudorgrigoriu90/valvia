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
  kind: 'spectral' | 'mmode';
  bounds: ViewBox;
  baselineY?: number;
  traces: { points: Point[]; label: string; kind: 'envelope' | 'ecg' | 'motion' }[];
  labels: { point: Point; text: string }[];
  marks: Mark[];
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
      (s.kind !== 'spectral' && s.kind !== 'mmode')
    )
      throw new Error('Invalid candidate signal: ' + String(s.id));
    const [x, y, w, h] = s.bounds;
    const contains = (p: Point) =>
      Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
    if (
      s.kind === 'spectral' &&
      (s.baselineY === undefined || !Number.isFinite(s.baselineY) || s.baselineY <= y || s.baselineY >= y + h)
    )
      throw new Error('Spectral diagram needs an explicit zero baseline');
    if (s.kind === 'mmode' && s.baselineY !== undefined)
      throw new Error('M-mode depth is not a spectral zero baseline');
    const applicable = s.traces.filter((t) => t.kind === (s.kind === 'spectral' ? 'envelope' : 'motion'));
    if (!applicable.length) throw new Error('Missing analysis trace');
    for (const t of s.traces) {
      if (
        !t.label ||
        t.points.length < 2 ||
        !t.points.every(contains) ||
        t.points.some((p, i) => i > 0 && p.x < (t.points[i - 1]?.x ?? p.x))
      )
        throw new Error('Invalid trace coordinates');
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
        if (
          s.kind !== 'spectral' ||
          mark.start.y !== s.baselineY ||
          mark.end.y !== s.baselineY ||
          !applicable.some((t) => equal(t.points[0], mark.start) && equal(t.points.at(-1), mark.end))
        )
          throw new Error('Timing endpoints must bound the same envelope on the baseline');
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
    ids.add(s.id);
  }
  return input as DraftSignal[];
}
