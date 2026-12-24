/** Synthetic unitless visual fixtures only; none are anatomical targets or sample recordings. */
import type { Mark } from './geometry';
import type { ViewBox } from './artwork';
const p = (x: number, y: number) => ({ x, y });
export const syntheticBounds: ViewBox = [-20, -10, 160, 120];
const points = [p(20, 25), p(45, 15), p(65, 40), p(55, 75), p(25, 70)];
export const syntheticMarks: readonly { title: string; mark: Mark }[] = [
  { title: 'Linear B', mark: { kind: 'linear', start: p(25, 25), end: p(90, 60), bar: 10 } },
  { title: 'PW A', mark: { kind: 'pw', start: p(40, 8), end: p(80, 90), focus: p(60, 49), bar: 12, gate: 12 } },
  { title: 'TDI A', mark: { kind: 'tdi', start: p(30, 8), end: p(90, 90), focus: p(60, 49), bar: 12, gate: 16 } },
  { title: 'Contour C', mark: { kind: 'contour', points } },
  { title: 'Peak A', mark: { kind: 'peak', point: p(50, 25), baselineY: 85 } },
  { title: 'CW C', mark: { kind: 'cw', start: p(40, 8), end: p(80, 90), focus: p(60, 49), radius: 7 } },
  { title: 'M-mode B', mark: { kind: 'mmode', start: p(10, 25), end: p(42, 70), spanX: 90 } },
  { title: 'VTI A', mark: { kind: 'vti', points: [p(15, 85), p(25, 45), p(45, 15), p(75, 35), p(105, 85)] } },
  { title: 'Time interval A', mark: { kind: 'time-interval', start: p(12, 30), end: p(87, 10), spanY: 100 } },
  { title: 'Deceleration A', mark: { kind: 'deceleration', start: p(20, 10), fit: p(40, 30), baselineY: 70 } },
  { title: 'Colour width B', mark: { kind: 'colour-width', start: p(35, 25), end: p(75, 65), bar: 8 } },
  {
    title: 'PISA C',
    mark: {
      kind: 'pisa',
      start: p(60, 20),
      end: p(60, 65),
      shell: [p(20, 65), p(30, 78), p(60, 85), p(90, 78), p(100, 65)],
    },
  },
  {
    title: 'Strain C',
    mark: {
      kind: 'strain',
      points: [p(10, 24), p(30, 36), p(60, 68), p(90, 76), p(110, 45)],
      point: p(60, 68),
      baselineY: 15,
    },
  },
  { title: 'Segment B', mark: { kind: 'segment', points, label: 'Synthetic segment' } },
];
