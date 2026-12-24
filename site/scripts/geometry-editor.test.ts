// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { initGeometryEditor, proposal, pointInBounds } from './geometry-editor';
const sha = 'a'.repeat(64),
  bounds = [-20, -10, 100, 100] as const;
const q = (selector: string) => {
  const e = document.querySelector<HTMLElement>(selector);
  if (!e) throw new Error('test fixture ' + selector);
  return e;
};
describe('private geometry proposal export', () => {
  it('rejects invalid frame, digest, empty term, insufficient or out-of-frame points', () => {
    const points = [
      { x: 0, y: 0 },
      { x: 20, y: 10 },
      { x: 10, y: 15 },
    ];
    expect(proposal('01A', sha, 'synthetic', points, bounds).status).toBe('unreviewed');
    expect(pointInBounds({ x: -20, y: -10 }, bounds)).toBe(true);
    expect(pointInBounds({ x: NaN, y: 0 }, bounds)).toBe(false);
    for (const wrong of [
      ['invalid', sha, 'synthetic', points],
      ['01A', 'wrong', 'synthetic', points],
      ['01A', sha, '', points],
      ['01A', sha, 'synthetic', points.slice(0, 2)],
      ['01A', sha, 'synthetic', [...points, { x: 999, y: 999 }]],
    ] as const)
      expect(() => proposal(wrong[0], wrong[1], wrong[2], wrong[3], bounds)).toThrow();
  });
  it('exports manual original coordinates and clears unfinished proposals when phase changes', () => {
    document.body.innerHTML = `<section data-viewer><button data-frame="01A" data-frame-sha="${sha}" data-view-box="-20 -10 100 100" data-asset="a.svg" aria-pressed="true">A</button><button data-frame="01B" data-frame-sha="${sha}" data-view-box="0 0 100 100" data-asset="b.svg" aria-pressed="false">B</button><details data-geometry-editor><svg data-geometry-svg><image data-geometry-image/><polygon data-geometry-polygon/></svg><input data-geometry-structure><input data-coordinate-x><input data-coordinate-y><button data-coordinate-add>Add</button><button data-coordinate-undo>Undo</button><button data-coordinate-clear>Clear</button><button data-geometry-export>Export</button><p data-geometry-status></p><ol data-geometry-list></ol><textarea data-geometry-output></textarea></details></section>`;
    const viewer = q('[data-viewer]');
    initGeometryEditor(viewer);
    q('[data-coordinate-add]').click();
    expect(q('[data-geometry-status]').textContent).toContain('Enter both');
    const x = q('[data-coordinate-x]') as HTMLInputElement,
      y = q('[data-coordinate-y]') as HTMLInputElement;
    const add = (a: string, b: string) => {
      x.value = a;
      y.value = b;
      q('[data-coordinate-add]').click();
    };
    add('999', '0');
    expect(q('[data-geometry-status]').textContent).toContain('outside');
    add('0', '0');
    add('20', '10');
    add('10', '15');
    (q('[data-geometry-structure]') as HTMLInputElement).value = 'synthetic';
    q('[data-geometry-export]').click();
    const output = q('[data-geometry-output]') as HTMLTextAreaElement;
    expect(JSON.parse(output.value)).toMatchObject({ frame: '01A', status: 'unreviewed' });
    q('[data-coordinate-undo]').click();
    expect(output.value).toBe('');
    q('[data-geometry-export]').click();
    expect(q('[data-geometry-status]').textContent).toContain('at least three');
    viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01B' } }));
    expect(q('[data-geometry-list]').children).toHaveLength(0);
    expect(q('[data-geometry-status]').textContent).toContain('01B');
    viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: 'bad' } }));
    expect(q('[data-geometry-editor]').hidden).toBe(true);
  });
});
