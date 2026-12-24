import { describe, expect, it } from 'vitest';
import { drawing, fitMatrix, applyMatrix, inverseMatrix, MARKS } from './geometry';
const p = (x: number, y: number) => ({ x, y });
const bounds = [-60, -10, 300, 200] as const;
const line = (x1: number, y1: number, x2: number, y2: number) => ({ x1, y1, x2, y2 });
describe('binding imaging visual conventions', () => {
  it('uses perpendicular time guides through the two crosses', () => {
    const result = drawing({ kind: 'time-interval', start: p(12, 30), end: p(87, 10), spanY: 100 }, bounds);
    expect(result.crosses).toEqual([p(12, 100), p(87, 100)]);
    expect(result.lines.map((l) => l.points)).toEqual([
      line(12, 30, 12, 100),
      line(87, 10, 87, 100),
      line(12, 100, 87, 100),
    ]);
  });
  it('places deceleration cross at true baseline intersection and refuses invalid extrapolation', () => {
    const result = drawing({ kind: 'deceleration', start: p(20, 10), fit: p(40, 30), baselineY: 70 }, bounds);
    expect(result.crosses).toEqual([p(20, 10), p(80, 70)]);
    expect(
      drawing({ kind: 'deceleration', start: p(20, 10), fit: p(40, 30), baselineY: 90 }, bounds).crosses[1],
    ).toEqual(p(100, 90));
    expect(() => drawing({ kind: 'deceleration', start: p(20, 10), fit: p(40, 10), baselineY: 70 }, bounds)).toThrow();
    expect(() =>
      drawing({ kind: 'deceleration', start: p(20, 10), fit: p(40, 30), baselineY: 1000 }, bounds),
    ).toThrow();
  });
  it('distinguishes PW/TDI transverse gate from continuous CW cursor and focus', () => {
    const start = p(0, 0),
      end = p(100, 100),
      focus = p(50, 50);
    const pw = drawing({ kind: 'pw', start, end, focus, gate: 10, bar: 8 }, bounds);
    const tdi = drawing({ kind: 'tdi', start, end, focus, gate: 10, bar: 8 }, bounds);
    const cw = drawing({ kind: 'cw', start, end, focus, radius: 8 }, bounds);
    expect(pw.lines).toHaveLength(3);
    expect(tdi.lines).toHaveLength(3);
    expect(cw.lines).toHaveLength(1);
    expect(cw.rings).toEqual([{ point: focus, radius: 8 }]);
    expect(pw.rings).toEqual([]);
  });
  it('implements all fourteen defined mark families with fixed style', () => {
    const start = p(20, 20),
      end = p(60, 70),
      points = [start, p(40, 40), end];
    const fixtures = [
      { kind: 'linear', start, end, bar: 8 },
      { kind: 'pw', start, end, focus: p(40, 45), gate: 10, bar: 8 },
      { kind: 'tdi', start, end, focus: p(40, 45), gate: 10, bar: 8 },
      { kind: 'contour', points },
      { kind: 'peak', point: start, baselineY: 90 },
      { kind: 'cw', start, end, focus: p(40, 45), radius: 8 },
      { kind: 'mmode', start, end, spanX: 100 },
      { kind: 'vti', points },
      { kind: 'time-interval', start, end, spanY: 100 },
      { kind: 'deceleration', start, fit: end, baselineY: 100 },
      { kind: 'colour-width', start, end, bar: 8 },
      { kind: 'pisa', start, end, shell: points },
      { kind: 'strain', points, point: p(40, 40), baselineY: 90 },
      { kind: 'segment', points, label: 'A' },
    ] as const;
    expect(fixtures.map((x) => x.kind)).toEqual(Object.keys(MARKS));
    expect(fixtures.map((x) => drawing(x, bounds).style)).toEqual([
      'B',
      'A',
      'A',
      'C',
      'A',
      'C',
      'B',
      'A',
      'A',
      'A',
      'B',
      'C',
      'C',
      'B',
    ]);
  });
  it('fits a negative-origin viewBox into a letterbox and inverts pointer transform', () => {
    const matrix = fitMatrix([-51, -4, 1260, 888], { width: 390, height: 600 });
    expect(applyMatrix(matrix, p(-51, -4)).x).toBeCloseTo(0);
    expect(applyMatrix(matrix, p(-51, -4)).y).toBeGreaterThan(0);
    const point = p(113, 200);
    const restored = applyMatrix(inverseMatrix(matrix), applyMatrix(matrix, point));
    expect(restored.x).toBeCloseTo(point.x);
    expect(restored.y).toBeCloseTo(point.y);
    expect(() => inverseMatrix([0, 0, 0, 0, 0, 0])).toThrow();
  });
});

describe('reject invalid synthetic mark geometry without clipping', () => {
  it('checks size, coordinates, points, span, fit and viewport', () => {
    const p0 = p(20, 20),
      p1 = p(30, 40);
    expect(() => drawing({ kind: 'linear', start: p0, end: p0, bar: 8 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'linear', start: p0, end: p1, bar: 0 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'linear', start: p(NaN, 0), end: p1, bar: 8 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'peak', point: p(1000, 0), baselineY: 80 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'peak', point: p(0, NaN), baselineY: 80 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'peak', point: p(-1000, 0), baselineY: 80 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'peak', point: p(0, -1000), baselineY: 80 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'peak', point: p(0, 1000), baselineY: 80 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'contour', points: [p0, p1] }, bounds)).toThrow();
    expect(() => drawing({ kind: 'segment', points: [p0, p1, p(20, 60)], label: '' }, bounds)).toThrow();
    expect(() => drawing({ kind: 'time-interval', start: p0, end: p(20, 60), spanY: 90 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'deceleration', start: p0, fit: p(20, 60), baselineY: 100 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'deceleration', start: p0, fit: p1, baselineY: 0 }, bounds)).toThrow();
    expect(() => drawing({ kind: 'cw', start: p0, end: p1, focus: p0, radius: Infinity }, bounds)).toThrow();
    for (const b of [
      [0, 0, 0, 100],
      [0, 0, 100, 0],
      [0, NaN, 100, 100],
    ] as const)
      expect(() => drawing({ kind: 'peak', point: p0, baselineY: 80 }, b)).toThrow();
    for (const viewport of [
      { width: 0, height: 100 },
      { width: 100, height: 0 },
      { width: NaN, height: 100 },
      { width: 100, height: NaN },
    ])
      expect(() => fitMatrix(bounds, viewport)).toThrow();
  });
});
