/** Source-specific candidate placements, never a clinical approval or release flag. */
import type { ViewBox } from './artwork';
import { drawing, MARKS, MARK_COLOURS, type Mark, type Point, type Drawing } from './geometry';
import type { ImagingFrame, ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';

export interface DraftFigure {
  id: string;
  method: string;
  frame: string;
  renderSha256: string;
  title: string;
  caption: string;
  evidenceField: string;
  mark:
    | Mark
    | { kind: 'mmode-cursor'; start: Point; end: Point }
    | { kind: 'axis-pair'; start: Point; end: Point; otherStart: Point; otherEnd: Point; bar: number };
  status: 'draft';
}

export function validateDraftFigures(
  input: unknown,
  manifest: ImagingManifest,
  methods: readonly ImagingMethodV2[],
): DraftFigure[] {
  if (!Array.isArray(input)) throw new Error('Invalid candidate figure list');
  const frames = new Map(manifest.views.flatMap((v) => v.frames.map((f) => [f.id, f] as const)));
  const ids = new Set<string>();
  for (const value of input as unknown[]) {
    if (!value || typeof value !== 'object') throw new Error('Invalid candidate figure record');
    const raw = value as Partial<DraftFigure>;
    const frame = frames.get(raw.frame ?? '');
    const method = methods.find((m) => m.id === raw.method);
    if (
      !raw.id ||
      !/^[a-z0-9-]+$/.test(raw.id) ||
      ids.has(raw.id) ||
      raw.status !== 'draft' ||
      !frame ||
      !method ||
      frame.renderSha256 !== raw.renderSha256 ||
      !method.candidateViews.includes(frame.view) ||
      (method.requiredFrames.length > 0 && !method.requiredFrames.some((r) => r.alternatives.includes(frame.id))) ||
      !raw.title?.trim() ||
      !raw.caption?.trim() ||
      !method.facts.some((f) => f.field === raw.evidenceField && f.evidence.some((e) => e.state === 'candidate')) ||
      !raw.mark ||
      (raw.mark.kind !== 'mmode-cursor' && raw.mark.kind !== 'axis-pair' && !Object.hasOwn(MARKS, raw.mark.kind))
    )
      throw new Error('Invalid or stale candidate figure: ' + String(raw.id));
    // Geometry validation in original viewBox; render never resizes the base artwork itself.
    draftFigureDrawing(raw.mark, frame.viewBox);
    ids.add(raw.id);
  }
  return input as DraftFigure[];
}

/** The same checked rendering boundary is used by both method cards and the view panel. */
export function renderDraftFigure(
  figure: DraftFigure,
  frame: Pick<ImagingFrame, 'id' | 'renderSha256' | 'viewBox'>,
): Drawing {
  if (figure.frame !== frame.id || figure.renderSha256 !== frame.renderSha256)
    throw new Error('Candidate geometry cannot be displayed on a different or stale base frame');
  return draftFigureDrawing(figure.mark, frame.viewBox);
}

/** M-mode acquisition cursor is not the independent M-mode displacement bracket. */
export function draftFigureDrawing(mark: DraftFigure['mark'], bounds: ViewBox): Drawing {
  if (mark.kind === 'axis-pair') {
    const first = drawing({ kind: 'linear', start: mark.start, end: mark.end, bar: mark.bar }, bounds);
    const second = drawing({ kind: 'linear', start: mark.otherStart, end: mark.otherEnd, bar: mark.bar }, bounds);
    const x1 = mark.end.x - mark.start.x,
      y1 = mark.end.y - mark.start.y,
      x2 = mark.otherEnd.x - mark.otherStart.x,
      y2 = mark.otherEnd.y - mark.otherStart.y;
    const scale = Math.hypot(x1, y1) * Math.hypot(x2, y2);
    const delta = Math.hypot(
      (mark.start.x + mark.end.x - mark.otherStart.x - mark.otherEnd.x) / 2,
      (mark.start.y + mark.end.y - mark.otherStart.y - mark.otherEnd.y) / 2,
    );
    if (Math.abs(x1 * x2 + y1 * y2) / scale > 0.001 || delta > 0.01)
      throw new Error('Candidate axes must be orthogonal and share their midpoint');
    return { ...first, lines: [...first.lines, ...second.lines] };
  }
  if (mark.kind !== 'mmode-cursor') return drawing(mark, bounds);
  const [x, y, w, h] = bounds;
  const contains = (p: Point) =>
    Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= x && p.x <= x + w && p.y >= y && p.y <= y + h;
  if (!contains(mark.start) || !contains(mark.end) || (mark.start.x === mark.end.x && mark.start.y === mark.end.y))
    throw new Error('Invalid candidate M-mode cursor');
  return {
    style: 'B',
    colour: MARK_COLOURS.B,
    lines: [{ points: { x1: mark.start.x, y1: mark.start.y, x2: mark.end.x, y2: mark.end.y }, dashed: false }],
    polylines: [],
    crosses: [],
    rings: [],
  };
}
