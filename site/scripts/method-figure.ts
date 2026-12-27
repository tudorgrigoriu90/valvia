import type { Figures } from '../lib/tte-atlas';
import type { MethodTarget } from '../lib/method-targets';

export async function fetchFigures(
  url: string,
  code: string | undefined,
  expected: string | undefined,
  signal?: AbortSignal,
) {
  const response = await (signal ? fetch(url, { signal }) : fetch(url));
  if (!response.ok || !expected) throw new Error('Missing Atlas illustration or integrity check');
  const bytes = await response.arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const actual = Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('');
  if (actual !== expected) throw new Error('Atlas illustration integrity mismatch');
  const figures = JSON.parse(new TextDecoder().decode(bytes)) as Figures;
  if (figures.entry.code !== code) throw new Error('Atlas illustration mismatch');
  return figures;
}

/** URL input is only a key into this article's finite, server-rendered allow list. */
export function requestedTarget(root: HTMLElement, params: URLSearchParams) {
  const ids = params.getAll('method');
  if (ids.length !== 1 || !root.dataset.methodTargets) return;
  const targets = JSON.parse(root.dataset.methodTargets) as MethodTarget[];
  return targets.find((t) => t.code === root.dataset.atlasCode && t.id === ids[0]);
}

export function selectFigures(entry: Figures['entry'], target: MethodTarget) {
  const view = target.view ?? entry.firstView ?? (entry.code === 'V21' ? 1 : 0);
  const panel = target.panel ?? entry.pairs?.[view] ?? entry.firstPanel ?? 0;
  if (entry.code !== target.code || !entry.art[view] || (entry.panels.length > 0 && !entry.panels[panel]))
    throw new Error('Unavailable Atlas target');
  return { ...entry, firstView: view, firstPanel: panel, compareDefault: false };
}

/** These seven reviewed layouts use native radio buttons, separate from the figure renderer. */
export function selectTemplate(doc: Document, target: MethodTarget) {
  for (const id of target.template ?? []) {
    const input = doc.getElementById(id);
    if (input?.tagName !== 'INPUT') throw new Error('Missing Atlas selection');
    (input as HTMLInputElement).checked = true;
  }
}
export function templatePicture(doc: Document, code: string, slot: MethodTarget['slot']) {
  const selectors: Record<string, string> = {
    M01: '.anatomy svg',
    M08: '.anatomy svg',
    M09: '.anatomy svg',
    M05: slot === 'signal' ? '.chart svg' : '.ed svg',
    M06: slot === 'signal' ? '.plot svg' : '.anatomy svg',
    M10: 'figure svg',
    S13: slot === 'signal' ? 'svg#plot' : 'svg',
  };
  return Array.from(doc.querySelectorAll<SVGSVGElement>(selectors[code] ?? 'svg')).find(
    (el) => el.getClientRects().length,
  );
}
