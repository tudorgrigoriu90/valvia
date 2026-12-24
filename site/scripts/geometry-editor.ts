import { applyMatrix, inverseMatrix, type Matrix, type Point } from '../../core/imaging/geometry';
import type { ViewBox } from '../../core/imaging/artwork';
import { createRegionProposal, type RegionProposal } from '../../core/imaging/region-proposal';
export interface GeometryProposal {
  schemaVersion: 1;
  frame: string;
  renderSha256: string;
  structure: string;
  points: Point[];
  status: 'unreviewed';
}
export function pointInBounds(point: Point, bounds: ViewBox) {
  const [x, y, w, h] = bounds;
  return (
    Number.isFinite(point.x) &&
    Number.isFinite(point.y) &&
    point.x >= x &&
    point.y >= y &&
    point.x <= x + w &&
    point.y <= y + h
  );
}
export function proposal(
  frame: string,
  renderSha256: string,
  structure: string,
  points: readonly Point[],
  bounds: ViewBox,
): GeometryProposal {
  if (
    !/^\d{2}[A-H]$/.test(frame) ||
    !/^[a-f0-9]{64}$/.test(renderSha256) ||
    !structure.trim() ||
    points.length < 3 ||
    points.some((p) => !pointInBounds(p, bounds))
  )
    throw new Error('Exact frame, structure and at least three valid points required');
  return {
    schemaVersion: 1,
    frame,
    renderSha256,
    structure: structure.trim(),
    points: [...points],
    status: 'unreviewed',
  };
}
export function initGeometryEditor(viewer: HTMLElement) {
  const editor = viewer.querySelector<HTMLElement>('[data-geometry-editor]');
  if (!editor) return;
  const svg = editor.querySelector<SVGSVGElement>('[data-geometry-svg]');
  const img = editor.querySelector<SVGImageElement>('[data-geometry-image]');
  const polygon = editor.querySelector<SVGPolygonElement>('[data-geometry-polygon]');
  const list = editor.querySelector<HTMLElement>('[data-geometry-list]');
  const status = editor.querySelector<HTMLElement>('[data-geometry-status]');
  const output = editor.querySelector<HTMLTextAreaElement>('[data-geometry-output]');
  const term = editor.querySelector<HTMLInputElement>('[data-geometry-structure]');
  let frame = '',
    sha = '',
    bounds: ViewBox = [0, 0, 1, 1],
    points: Point[] = [];
  let anchor: Point | undefined, leader: Point | undefined;
  const input = (selector: string) => editor.querySelector<HTMLInputElement | HTMLSelectElement>(selector);
  const target = () => input('[data-coordinate-target]')?.value ?? 'polygon';
  const render = () => {
    polygon?.setAttribute('points', points.map((p) => `${String(p.x)},${String(p.y)}`).join(' '));
    if (list) {
      list.replaceChildren();
      for (const p of points) {
        const li = document.createElement('li');
        li.textContent = `${p.x.toFixed(2)}, ${p.y.toFixed(2)}`;
        list.append(li);
      }
      for (const [label, p] of [
        ['Anchor', anchor],
        ['Leader', leader],
      ] as const) {
        if (!p) continue;
        const li = document.createElement('li');
        li.textContent = label + ': ' + p.x.toFixed(2) + ', ' + p.y.toFixed(2);
        list.append(li);
      }
      const line = editor.querySelector<SVGLineElement>('[data-geometry-leader]');
      if (line) {
        line.toggleAttribute('data-hidden', !anchor || !leader);
        if (anchor && leader) {
          line.setAttribute('x1', String(anchor.x));
          line.setAttribute('y1', String(anchor.y));
          line.setAttribute('x2', String(leader.x));
          line.setAttribute('y2', String(leader.y));
        }
      }
    }
    if (status)
      status.textContent = String(points.length) + ' proposed points on ' + (frame || 'no available frame') + '.';
    if (output) output.value = '';
  };
  const select = (id?: string) => {
    const selected = [...viewer.querySelectorAll<HTMLButtonElement>('[data-frame]')].find(
      (b) => b.dataset.frame === id,
    );
    frame = selected?.dataset.frame ?? '';
    sha = selected?.dataset.frameSha ?? '';
    points = [];
    anchor = undefined;
    leader = undefined;
    for (const [selector, value] of [
      ['[data-coordinate-target]', 'polygon'],
      ['[data-geometry-visibility]', 'visible'],
      ['[data-geometry-level]', 'essential'],
      ['[data-geometry-priority]', '0'],
      ['[data-geometry-tolerance]', '0'],
      ['[data-geometry-confidence]', 'uncertain'],
    ]) {
      const field = input(selector ?? '');
      if (field) field.value = value ?? '';
    }
    if (term) term.value = '';
    const display = input('[data-geometry-term]');
    if (display) display.value = '';
    if (!selected) {
      editor.hidden = true;
      render();
      return;
    }
    const values = selected.dataset.viewBox?.split(' ').map(Number) ?? [];
    if (values.length !== 4 || values.some((v) => !Number.isFinite(v))) {
      editor.hidden = true;
      render();
      return;
    }
    bounds = [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0, values[3] ?? 0];
    editor.hidden = false;
    svg?.setAttribute('viewBox', bounds.join(' '));
    img?.setAttribute('href', selected.dataset.asset ?? '');
    img?.setAttribute('x', String(bounds[0]));
    img?.setAttribute('y', String(bounds[1]));
    img?.setAttribute('width', String(bounds[2]));
    img?.setAttribute('height', String(bounds[3]));
    render();
  };
  const add = (p: Point) => {
    if (!frame || !pointInBounds(p, bounds)) {
      if (status) status.textContent = 'Proposed coordinate is outside the current frame.';
      return;
    }
    if (target() === 'anchor') anchor = p;
    else if (target() === 'leader') leader = p;
    else points.push(p);
    render();
  };
  svg?.addEventListener('click', (event) => {
    const ctm = svg.getScreenCTM();
    if (!ctm) return;
    const matrix: Matrix = [ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f];
    try {
      add(applyMatrix(inverseMatrix(matrix), { x: event.clientX, y: event.clientY }));
    } catch {
      if (status) status.textContent = 'Cannot invert the displayed transform.';
    }
  });
  editor.querySelector('[data-coordinate-add]')?.addEventListener('click', () => {
    const x = editor.querySelector<HTMLInputElement>('[data-coordinate-x]')?.value.trim();
    const y = editor.querySelector<HTMLInputElement>('[data-coordinate-y]')?.value.trim();
    if (!x || !y) {
      if (status) status.textContent = 'Enter both coordinates.';
      return;
    }
    add({ x: Number(x), y: Number(y) });
  });
  editor.querySelector('[data-coordinate-undo]')?.addEventListener('click', () => {
    if (target() === 'anchor') anchor = undefined;
    else if (target() === 'leader') leader = undefined;
    else points.pop();
    render();
  });
  editor.querySelector('[data-coordinate-clear]')?.addEventListener('click', () => {
    points = [];
    anchor = undefined;
    leader = undefined;
    render();
  });
  editor.querySelector('[data-geometry-export]')?.addEventListener('click', () => {
    try {
      const result = proposal(frame, sha, term?.value ?? '', points, bounds);
      if (output) output.value = JSON.stringify(result, null, 2);
      if (status) status.textContent = 'Proposal prepared. Copy JSON for independent review.';
    } catch {
      if (status) status.textContent = 'Supply a structure and at least three valid points on the current frame.';
    }
  });
  editor.querySelector('[data-geometry-export-complete]')?.addEventListener('click', () => {
    try {
      const result = createRegionProposal(
        {
          frame,
          renderSha256: sha,
          structure: term?.value ?? '',
          term: input('[data-geometry-term]')?.value ?? '',
          visibility: (input('[data-geometry-visibility]')?.value ?? 'visible') as RegionProposal['visibility'],
          polygon: points,
          ...(anchor ? { anchor } : {}),
          ...(leader ? { leader } : {}),
          level: (input('[data-geometry-level]')?.value ?? 'essential') as RegionProposal['level'],
          priority: Number(input('[data-geometry-priority]')?.value ?? ''),
          tolerance: Number(input('[data-geometry-tolerance]')?.value ?? ''),
          confidence: (input('[data-geometry-confidence]')?.value ?? 'uncertain') as RegionProposal['confidence'],
        },
        bounds,
      );
      if (output) output.value = JSON.stringify(result, null, 2);
      if (status)
        status.textContent = 'Complete region proposal prepared; clinical review and quiz approval remain separate.';
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : 'Invalid region proposal.';
    }
  });
  viewer.addEventListener('imagingframechange', (event) => {
    if (event instanceof CustomEvent) select((event.detail as { id?: string }).id);
  });
  select(viewer.querySelector<HTMLButtonElement>('[data-frame][aria-pressed=true]')?.dataset.frame);
}
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) initGeometryEditor(viewer);
