import { withBase } from '../../core/site/base-path';

/** Comparison is explicitly selected, transient, and does not infer a shared phase or scale. */
export function initComparison(root: HTMLElement) {
  const box = root.querySelector<HTMLDetailsElement>('[data-view-comparison]');
  if (!box) return;
  const select = box.querySelector<HTMLSelectElement>('[data-compare-frame]');
  const current = box.querySelector<HTMLImageElement>('[data-compare-current]');
  const other = box.querySelector<HTMLImageElement>('[data-compare-other]');
  const currentCaption = box.querySelector<HTMLElement>('[data-compare-current-caption]');
  const otherCaption = box.querySelector<HTMLElement>('[data-compare-other-caption]');
  const status = box.querySelector<HTMLElement>('[data-compare-status]');
  const link = box.querySelector<HTMLAnchorElement>('[data-compare-other-link]');
  let frame: string | undefined;
  const show = (
    img: HTMLImageElement | null,
    caption: HTMLElement | null,
    id: string | undefined,
    asset: string | undefined,
    alt: string | undefined,
  ) => {
    if (img) {
      img.hidden = !asset || !id;
      if (asset && id) {
        img.src = asset;
        img.alt = alt ?? id;
      } else {
        img.removeAttribute('src');
        img.alt = '';
      }
    }
    if (caption) caption.textContent = asset && id ? id + ' · ' + (alt ?? '') : 'No frame selected.';
  };
  const refresh = () => {
    if (!box.open) {
      show(current, currentCaption, undefined, undefined, undefined);
      show(other, otherCaption, undefined, undefined, undefined);
      if (link) link.hidden = true;
      return;
    }
    const first = [...root.querySelectorAll<HTMLButtonElement>('[data-frame]')].find((b) => b.dataset.frame === frame);
    const second = select?.selectedOptions[0];
    const valid =
      !!second?.value && /^\d{2}[A-H]$/.test(second.value) && second.dataset.view === second.value.slice(0, 2);
    show(current, currentCaption, first?.dataset.frame, first?.dataset.asset, first?.dataset.alt);
    show(
      other,
      otherCaption,
      valid ? second.value : undefined,
      valid ? second.dataset.asset : undefined,
      valid ? second.dataset.alt : undefined,
    );
    if (link) {
      link.hidden = !valid;
      if (valid)
        link.href = withBase(
          document.documentElement.dataset.base ?? '/',
          `echo-by-view/tte/${second.dataset.view ?? ''}/?frame=${second.value}`,
        );
    }
    if (status)
      status.textContent = valid
        ? 'Independent frame comparison, no matched timing assumed.'
        : 'Choose a second frame.';
  };
  box.addEventListener('toggle', refresh);
  select?.addEventListener('change', refresh);
  root.addEventListener('imagingframechange', (e) => {
    if (e instanceof CustomEvent) {
      frame = (e.detail as { id?: string }).id;
      refresh();
    }
  });
  frame = root.querySelector<HTMLButtonElement>('[data-frame][aria-pressed=true]')?.dataset.frame;
  refresh();
}
export function initStructureSearch(root: HTMLElement) {
  const input = root.querySelector<HTMLInputElement>('[data-structure-search]');
  const entries = [...root.querySelectorAll<HTMLElement>('[data-structure-entry]')];
  const count = root.querySelector<HTMLElement>('[data-structure-search-count]');
  const apply = () => {
    const terms = (input?.value ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const entry of entries)
      entry.hidden = !terms.every((word) => (entry.dataset.terms ?? '').toLowerCase().includes(word));
    if (count)
      count.textContent =
        String(entries.filter((e) => !e.hidden).length) +
        (root.hasAttribute('data-draft-structure-index') ? ' draft structure matches' : ' reviewed structure matches');
  };
  if (root.hasAttribute('data-draft-structure-index')) {
    const selected = new URLSearchParams(location.search).getAll('draft-structure');
    const entry = selected.length === 1 ? entries.find((e) => e.dataset.structureId === selected[0]) : undefined;
    if (entry && input) {
      input.value = entry.dataset.terms ?? '';
      root.setAttribute('open', '');
      entry.querySelector('details')?.setAttribute('open', '');
    }
  }
  input?.addEventListener('input', apply);
  apply();
}
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) initComparison(viewer);
const directory = document.querySelector<HTMLElement>('[data-private-echo-view]');
if (directory) {
  const indices = directory.querySelectorAll<HTMLElement>('[data-structure-index]');
  if (indices.length) indices.forEach(initStructureSearch);
  else initStructureSearch(directory);
}
