import type { Slide, Axis } from '../atlas/figures.mjs';
import type { MethodTarget } from '../lib/method-targets';
import type { Figures } from '../lib/tte-atlas';

type Entry = Figures['entry'];
export function firstSlide(entry: Entry): Slide {
  return { view: entry.firstView ?? (entry.code === 'V21' ? 1 : 0), panel: entry.firstPanel ?? 0 };
}

// One-based addresses only. Never decode URLs, selectors or asset paths from reader state.
export function pageIndex(params: URLSearchParams, key: string) {
  const values = params.getAll(key);
  if (values.length !== 1 || !/^[1-9]\d?$/.test(values[0] ?? '')) return;
  return Number(values[0]) - 1;
}
export function readSlide(entry: Entry, params: URLSearchParams): Slide {
  const start = firstSlide(entry);
  const view = params.has('view') ? pageIndex(params, 'view') : start.view;
  const panel = params.has('panel') ? pageIndex(params, 'panel') : start.panel;
  if (view === undefined || panel === undefined || !entry.art[view]) return start;
  if ((params.has('panel') || panel !== 0) && !entry.panels[panel]) return start;
  if (entry.code === 'M07' && panel !== view) return start;
  return { view, panel };
}

export function slideUrl(url: string, start: Slide, slide: Slide) {
  const address = new URL(url, location.href);
  for (const key of ['view', 'panel'] as const) {
    if (slide[key] === start[key]) address.searchParams.delete(key);
    else address.searchParams.set(key, String(slide[key] + 1));
  }
  return address;
}

export function templateUrl(url: string, index: number, slot: MethodTarget['slot']) {
  const address = new URL(url, location.href);
  address.searchParams.set('picture', String(index + 1));
  address.searchParams.set('part', slot);
  return address;
}

export function savePicture(address: URL) {
  if (address.href !== location.href) history.replaceState(history.state, '', address);
}

// FAC is one measurement using two tracings. The neonatal article also has unrelated LV views.
export function facPhase(target: MethodTarget, view: number) {
  return (
    view < 2 &&
    ((target.code === 'M04' && target.parameter === 'rv-fractional-area-change') ||
      (target.code === 'C02' && target.parameter === 'rv-fac-fraction'))
  );
}

export function differentExample(target: MethodTarget, start: Slide, slide: Slide, axis: Axis) {
  if (facPhase(target, slide.view)) return false;
  if (target.code === 'R09' && ['spap', 'rvsp'].includes(target.parameter)) return false;
  // Two tracings may share a single acquisition. Returning to that acquisition
  // must not reinstate the first tracing's formula while the other is selected.
  const changedPanel = slide.panel !== start.panel;
  if (axis === 'panel') return changedPanel;
  return slide.view !== start.view || (target.slot === 'signal' && changedPanel);
}
