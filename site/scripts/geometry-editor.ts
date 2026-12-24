import { applyMatrix, inverseMatrix, type Matrix, type Point } from '../../core/imaging/geometry';
import type { ViewBox } from '../../core/imaging/artwork';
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
    !/^\w{64}$/.test(renderSha256) ||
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
  const render = () => {
    polygon?.setAttribute('points', points.map((p) => `${String(p.x)},${String(p.y)}`).join(' '));
    if (list) {
      list.replaceChildren();
      for (const p of points) {
        const li = document.createElement('li');
        li.textContent = `${p.x.toFixed(2)}, ${p.y.toFixed(2)}`;
        list.append(li);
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
    if (term) term.value = '';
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
    points.push(p);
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
    points.pop();
    render();
  });
  editor.querySelector('[data-coordinate-clear]')?.addEventListener('click', () => {
    points = [];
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
  viewer.addEventListener('imagingframechange', (event) => {
    if (event instanceof CustomEvent) select((event.detail as { id?: string }).id);
  });
  select(viewer.querySelector<HTMLButtonElement>('[data-frame][aria-pressed=true]')?.dataset.frame);
}
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) initGeometryEditor(viewer);
