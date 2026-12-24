/** Schematic annotation geometry only. Coordinates have no clinical units or pixel-to-value conversion. */
import type { ViewBox } from './artwork';
export interface Point {
  x: number;
  y: number;
}
export const MARKS = {
  linear: 'B',
  pw: 'A',
  tdi: 'A',
  contour: 'C',
  peak: 'A',
  cw: 'C',
  mmode: 'B',
  vti: 'A',
  'time-interval': 'A',
  deceleration: 'A',
  'colour-width': 'B',
  pisa: 'C',
  strain: 'C',
  segment: 'B',
} as const;
export const MARK_COLOURS = { A: '#FFDA48', B: '#45F5DC', C: '#FFFFFF' } as const;
export type Mark =
  | { kind: 'linear' | 'colour-width'; start: Point; end: Point; bar: number }
  | { kind: 'pw' | 'tdi'; start: Point; end: Point; focus: Point; gate: number; bar: number }
  | { kind: 'contour' | 'vti'; points: readonly Point[] }
  | { kind: 'peak'; point: Point; baselineY: number }
  | { kind: 'cw'; start: Point; end: Point; focus: Point; radius: number }
  | { kind: 'mmode'; start: Point; end: Point; spanX: number }
  | { kind: 'time-interval'; start: Point; end: Point; spanY: number }
  | { kind: 'deceleration'; start: Point; fit: Point; baselineY: number }
  | { kind: 'pisa'; start: Point; end: Point; shell: readonly Point[] }
  | { kind: 'strain'; points: readonly Point[]; point: Point; baselineY: number }
  | { kind: 'segment'; points: readonly Point[]; label: string };
interface Line {
  points: { x1: number; y1: number; x2: number; y2: number };
  dashed: boolean;
  contrast?: boolean;
}
interface Poly {
  points: readonly Point[];
  dashed: boolean;
  closed: boolean;
  fillOpacity: number;
}
interface Ring {
  point: Point;
  radius: number;
}
export interface Drawing {
  style: (typeof MARKS)[keyof typeof MARKS];
  colour: string;
  lines: Line[];
  polylines: Poly[];
  crosses: Point[];
  rings: Ring[];
  label?: string;
}
const point = (x: number, y: number): Point => ({ x, y });
const unit = (a: Point, b: Point): Point => {
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  if (!d || !Number.isFinite(d)) throw new Error('Undefined mark direction');
  return point((b.x - a.x) / d, (b.y - a.y) / d);
};
const shift = (p: Point, v: Point, n: number) => point(p.x + v.x * n, p.y + v.y * n);
function endpoint(points: readonly Point[], last: boolean): Point {
  const p = last ? points.at(-1) : points[0];
  if (!p) throw new Error('Empty mark');
  return p;
}
export function drawing(mark: Mark, bounds: ViewBox): Drawing {
  const [x, y, w, h] = bounds;
  if (!bounds.every(Number.isFinite) || w <= 0 || h <= 0) throw new Error('Invalid mark bounds');
  const check = (p: Point) => {
    if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || p.x < x || p.x > x + w || p.y < y || p.y > y + h)
      throw new Error('Mark outside drawing bounds');
    return p;
  };
  const size = (n: number) => {
    if (!Number.isFinite(n) || n <= 0) throw new Error('Invalid mark extent');
    return n;
  };
  const style = MARKS[mark.kind];
  const result: Drawing = { style, colour: MARK_COLOURS[style], lines: [], polylines: [], crosses: [], rings: [] };
  const line = (a: Point, b: Point, dashed = false, contrast = false) => {
    check(a);
    check(b);
    result.lines.push({ points: { x1: a.x, y1: a.y, x2: b.x, y2: b.y }, dashed, ...(contrast ? { contrast } : {}) });
  };
  const cross = (p: Point) => result.crosses.push(check(p));
  const ring = (p: Point, radius: number) => result.rings.push({ point: check(p), radius: size(radius) });
  const poly = (points: readonly Point[], closed: boolean, fillOpacity = 0, dashed = false) => {
    if (points.length < (closed ? 3 : 2)) throw new Error('Too few mark points');
    points.forEach(check);
    result.polylines.push({ points, dashed, closed, fillOpacity });
  };
  const transverse = (p: Point, v: Point, extent: number, contrast = false) => {
    const normal = point(-v.y, v.x);
    line(shift(p, normal, -size(extent) / 2), shift(p, normal, extent / 2), false, contrast);
  };
  switch (mark.kind) {
    case 'linear':
    case 'colour-width': {
      const v = unit(mark.start, mark.end),
        contrast = mark.kind === 'colour-width';
      line(mark.start, mark.end, false, contrast);
      transverse(mark.start, v, mark.bar, contrast);
      transverse(mark.end, v, mark.bar, contrast);
      break;
    }
    case 'pw':
    case 'tdi': {
      const v = unit(mark.start, mark.end);
      line(mark.start, mark.end);
      const focus = check(mark.focus);
      transverse(shift(focus, v, -size(mark.gate) / 2), v, mark.bar);
      transverse(shift(focus, v, mark.gate / 2), v, mark.bar);
      break;
    }
    case 'cw':
      line(mark.start, mark.end);
      ring(mark.focus, mark.radius);
      break;
    case 'contour':
      poly(mark.points, true, 0.15);
      ring(endpoint(mark.points, false), 3);
      ring(endpoint(mark.points, true), 3);
      break;
    case 'peak':
      line(mark.point, point(mark.point.x, mark.baselineY), true);
      cross(mark.point);
      break;
    case 'mmode': {
      const a = point(mark.spanX, mark.start.y),
        b = point(mark.spanX, mark.end.y);
      line(mark.start, a, true);
      line(mark.end, b, true);
      line(a, b);
      line(shift(a, point(1, 0), -4), shift(a, point(1, 0), 4));
      line(shift(b, point(1, 0), -4), shift(b, point(1, 0), 4));
      break;
    }
    case 'vti':
      poly(mark.points, false, 0, true);
      cross(endpoint(mark.points, false));
      cross(endpoint(mark.points, true));
      break;
    case 'time-interval': {
      if (mark.start.x === mark.end.x) throw new Error('Undefined interval');
      const a = point(mark.start.x, mark.spanY),
        b = point(mark.end.x, mark.spanY);
      line(mark.start, a, true);
      line(mark.end, b, true);
      line(a, b, true);
      cross(a);
      cross(b);
      break;
    }
    case 'deceleration': {
      const dx = mark.fit.x - mark.start.x,
        dy = mark.fit.y - mark.start.y;
      if (dx === 0 || dy === 0 || !Number.isFinite(dx) || !Number.isFinite(dy))
        throw new Error('No baseline intersection');
      const t = (mark.baselineY - mark.start.y) / dy;
      if (t <= 0) throw new Error('Invalid forward baseline intersection');
      const end = point(mark.start.x + t * dx, mark.baselineY);
      check(mark.fit);
      line(mark.start, end, true);
      cross(mark.start);
      cross(end);
      break;
    }
    case 'pisa':
      line(mark.start, mark.end);
      ring(mark.start, 3);
      ring(mark.end, 3);
      poly(mark.shell, false);
      break;
    case 'strain':
      poly(mark.points, false);
      line(mark.point, point(mark.point.x, mark.baselineY), true);
      ring(mark.point, 4);
      break;
    case 'segment':
      poly(mark.points, true);
      if (!mark.label.trim()) throw new Error('Missing segment identifier');
      result.label = mark.label;
      break;
  }
  return result;
}
export type Matrix = readonly [number, number, number, number, number, number];
export function fitMatrix(viewBox: ViewBox, viewport: { width: number; height: number }): Matrix {
  const [x, y, w, h] = viewBox;
  if (
    !viewBox.every(Number.isFinite) ||
    w <= 0 ||
    h <= 0 ||
    !Number.isFinite(viewport.width) ||
    !Number.isFinite(viewport.height) ||
    viewport.width <= 0 ||
    viewport.height <= 0
  )
    throw new Error('Invalid viewport');
  const scale = Math.min(viewport.width / w, viewport.height / h);
  return [
    scale,
    0,
    0,
    scale,
    (viewport.width - w * scale) / 2 - x * scale,
    (viewport.height - h * scale) / 2 - y * scale,
  ];
}
export function applyMatrix([a, b, c, d, e, f]: Matrix, p: Point): Point {
  return point(a * p.x + c * p.y + e, b * p.x + d * p.y + f);
}
export function inverseMatrix([a, b, c, d, e, f]: Matrix): Matrix {
  const determinant = a * d - b * c;
  if (!determinant || !Number.isFinite(determinant)) throw new Error('Noninvertible transform');
  return [
    d / determinant,
    -b / determinant,
    -c / determinant,
    a / determinant,
    (c * f - d * e) / determinant,
    (b * e - a * f) / determinant,
  ];
}

function onSegment(p: Point, a: Point, b: Point) {
  const cross = (p.y - a.y) * (b.x - a.x) - (p.x - a.x) * (b.y - a.y);
  return (
    Math.abs(cross) < 1e-8 &&
    p.x >= Math.min(a.x, b.x) &&
    p.x <= Math.max(a.x, b.x) &&
    p.y >= Math.min(a.y, b.y) &&
    p.y <= Math.max(a.y, b.y)
  );
}
export function pointInPolygon(p: Point, polygon: readonly Point[]): boolean {
  let inside = false;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i],
      b = polygon[(i + 1) % polygon.length];
    if (!a || !b) continue;
    if (onSegment(p, a, b)) return true;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
  }
  return inside;
}
