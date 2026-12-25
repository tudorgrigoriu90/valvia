/** Local educational rehearsal viewer; only allowlisted rendered frame, mode and label IDs enter history. */
export function initReleaseView(root: HTMLElement) {
  const frames = [...root.querySelectorAll<HTMLButtonElement>('[data-release-frame]')];
  const modes = [...root.querySelectorAll<HTMLButtonElement>('[data-release-mode]')];
  const canvas = root.querySelector<SVGSVGElement>('[data-release-canvas]');
  const image = root.querySelector<SVGImageElement>('[data-release-image]');
  const status = root.querySelector<HTMLElement>('[data-release-status]');
  const groups = [...root.querySelectorAll<SVGElement>('[data-release-label-frame]')];
  let frame: string | undefined,
    mode = 'clean',
    structure: string | undefined,
    zoom = 1,
    missing = false;
  const has = (id: string | undefined, selected: string | undefined) =>
    !!id &&
    groups.some(
      (g) =>
        g.dataset.releaseLabelFrame === selected &&
        [...g.querySelectorAll<SVGElement>('[data-release-label]')].some((l) => l.dataset.releaseLabel === id),
    );
  const firstImg = root.querySelector<HTMLImageElement>('[data-release-compare-current]');
  const firstCaption = root.querySelector<HTMLElement>('[data-release-compare-current-caption]');
  const otherImg = root.querySelector<HTMLImageElement>('[data-release-compare-other]');
  const otherCaption = root.querySelector<HTMLElement>('[data-release-compare-other-caption]');
  const otherLink = root.querySelector<HTMLAnchorElement>('[data-release-compare-link]');
  const compare = root.querySelector<HTMLSelectElement>('[data-release-compare-frame]');
  function updateComparison(chosen: HTMLButtonElement | undefined) {
    if (firstImg) {
      firstImg.hidden = !chosen;
      if (chosen) {
        firstImg.src = chosen.dataset.asset ?? '';
        firstImg.alt = chosen.dataset.alt ?? '';
      } else firstImg.removeAttribute('src');
    }
    if (firstCaption)
      firstCaption.textContent = chosen
        ? String(chosen.dataset.releaseFrame) + ' · ' + (chosen.dataset.alt ?? '')
        : 'No valid current frame.';
    const other = compare?.selectedOptions[0];
    const valid = !!other?.value && !!other.dataset.asset && !!other.dataset.view;
    if (otherImg) {
      otherImg.hidden = !valid;
      if (valid) {
        otherImg.src = other.dataset.asset ?? '';
        otherImg.alt = other.dataset.alt ?? '';
      } else otherImg.removeAttribute('src');
    }
    if (otherCaption)
      otherCaption.textContent = valid ? other.value + ' · ' + (other.dataset.alt ?? '') : 'Choose a second frame.';
    if (otherLink) {
      otherLink.hidden = !valid;
      if (valid) {
        const prefix = document.documentElement.dataset.base ?? '/';
        otherLink.href = prefix + 'echo-by-view/tte/' + String(other.dataset.view) + '/?frame=' + other.value;
      } else otherLink.removeAttribute('href');
    }
  }
  compare?.addEventListener('change', () => {
    updateComparison(frames.find((f) => f.dataset.releaseFrame === frame));
  });
  function update() {
    const chosen = frames.find((f) => f.dataset.releaseFrame === frame);
    for (const f of frames) f.setAttribute('aria-pressed', String(f === chosen));
    const box = chosen?.dataset.box?.split(' ').map(Number) ?? [];
    updateComparison(chosen);
    if (
      !chosen ||
      !canvas ||
      !image ||
      box.length !== 4 ||
      box.some((n) => !Number.isFinite(n)) ||
      (box[2] ?? 0) <= 0 ||
      (box[3] ?? 0) <= 0
    ) {
      canvas?.setAttribute('hidden', '');
      frame = undefined;
      if (status) status.textContent = 'Requested exact frame unavailable. Select a listed frame.';
    } else {
      canvas.removeAttribute('hidden');
      canvas.setAttribute('viewBox', box.join(' '));
      canvas.setAttribute('aria-label', chosen.dataset.alt ?? 'Illustrated anatomy');
      image.setAttribute('href', chosen.dataset.asset ?? '');
      ['x', 'y', 'width', 'height'].forEach((a, i) => {
        image.setAttribute(a, String(box[i]));
      });
      if (status) status.textContent = String(frame) + ' · ' + chosen.textContent.trim();
      canvas.style.width = String(zoom * 100) + '%';
    }
    for (const m of modes) m.setAttribute('aria-pressed', String(m.dataset.releaseMode === mode));
    root.querySelectorAll<HTMLElement>('[data-release-panel]').forEach((p) => {
      p.hidden = p.dataset.releasePanel !== mode;
    });
    for (const g of groups) {
      const hidden = mode !== 'teaching' || g.dataset.releaseLabelFrame !== frame;
      g.toggleAttribute('data-release-label-hidden', hidden);
      g.classList.toggle('callout-hidden', hidden);
      for (const l of g.querySelectorAll<SVGElement>('[data-release-label]')) {
        l.classList.toggle('callout-muted', !!structure && l.dataset.releaseLabel !== structure);
        l.classList.toggle('callout-selected', !!structure && l.dataset.releaseLabel === structure);
      }
    }
    let hasLabels = false;
    for (const panel of root.querySelectorAll<HTMLElement>('[data-release-legend]')) {
      panel.hidden = mode !== 'teaching' || panel.dataset.releaseLegend !== frame;
      if (!panel.hidden && panel.querySelector('[data-release-select]')) hasLabels = true;
    }
    for (const b of root.querySelectorAll<HTMLButtonElement>('[data-release-select]'))
      b.setAttribute('aria-pressed', String(b.dataset.releaseSelect === structure));
    const empty = root.querySelector<HTMLElement>('[data-release-label-empty]');
    if (empty) empty.hidden = hasLabels;
    const labelStatus = root.querySelector<HTMLElement>('[data-release-structure-status]');
    if (labelStatus)
      labelStatus.textContent = missing
        ? 'Requested structure is not proposed on this frame. No highlight inferred.'
        : structure
          ? 'One candidate callout selected.'
          : '';
    let hasMethods = false;
    for (const p of root.querySelectorAll<HTMLElement>('[data-release-method-frame]')) {
      p.hidden = mode !== 'measurement' || p.dataset.releaseMethodFrame !== frame;
      if (!p.hidden) hasMethods = true;
    }
    const methodEmpty = root.querySelector<HTMLElement>('[data-release-method-empty]');
    if (methodEmpty) methodEmpty.hidden = hasMethods;
  }
  function write() {
    const u = new URL(location.href);
    if (frame) u.searchParams.set('frame', frame);
    else u.searchParams.delete('frame');
    u.searchParams.set('mode', mode);
    if (structure) u.searchParams.set('structure', structure);
    else u.searchParams.delete('structure');
    history.pushState(null, '', u);
  }
  function restore() {
    const q = new URLSearchParams(location.search);
    const f = q.getAll('frame');
    frame = f.length === 1 ? f[0] : f.length === 0 ? root.dataset.defaultFrame : undefined;
    const m = q.getAll('mode');
    mode = m.length === 1 && modes.some((b) => b.dataset.releaseMode === m[0]) ? (m[0] ?? 'clean') : 'clean';
    const s = q.getAll('structure');
    structure = s.length === 1 && has(s[0], frame) ? s[0] : undefined;
    missing = s.length > 0 && !structure;
    zoom = 1;
    update();
  }
  for (const b of frames)
    b.addEventListener('click', () => {
      frame = b.dataset.releaseFrame;
      zoom = 1;
      if (structure && !has(structure, frame)) {
        structure = undefined;
        missing = true;
      }
      update();
      write();
    });
  for (const b of modes)
    b.addEventListener('click', () => {
      mode = b.dataset.releaseMode ?? 'clean';
      update();
      write();
    });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-release-select]'))
    b.addEventListener('click', () => {
      if (mode !== 'teaching' || !has(b.dataset.releaseSelect, frame)) return;
      structure = b.dataset.releaseSelect;
      missing = false;
      update();
      write();
    });
  root.querySelector('[data-release-clear]')?.addEventListener('click', () => {
    structure = undefined;
    missing = false;
    update();
    write();
  });
  for (const b of root.querySelectorAll<HTMLButtonElement>('[data-release-zoom]'))
    b.addEventListener('click', () => {
      zoom =
        b.dataset.releaseZoom === 'in'
          ? Math.min(3, zoom + 0.25)
          : b.dataset.releaseZoom === 'out'
            ? Math.max(1, zoom - 0.25)
            : 1;
      update();
    });
  root.querySelector('[data-release-fullscreen]')?.addEventListener('click', () => {
    const stage = root.querySelector<HTMLElement>('[data-release-stage]');
    if (stage?.requestFullscreen) {
      void stage.requestFullscreen().catch(() => {
        if (status) status.textContent = 'Fullscreen unavailable in this browser.';
      });
    }
  });
  addEventListener('popstate', restore);
  restore();
}
const viewer = document.querySelector<HTMLElement>('[data-release-view]');
if (viewer) initReleaseView(viewer);
const directory = document.querySelector<HTMLElement>('[data-release-structure-index]');
if (directory) {
  const entries = [...directory.querySelectorAll<HTMLElement>('[data-release-structure-entry]')];
  const search = directory.querySelector<HTMLInputElement>('[data-release-structure-search]');
  const filter = () => {
    const words = (search?.value ?? '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    for (const e of entries) e.hidden = !words.every((w) => (e.dataset.terms ?? '').toLowerCase().includes(w));
  };
  const requested = new URLSearchParams(location.search).getAll('structure');
  const exact =
    requested.length === 1 ? entries.find((e) => e.dataset.releaseStructureEntry === requested[0]) : undefined;
  if (exact && search) {
    directory.setAttribute('open', '');
    exact.querySelector('details')?.setAttribute('open', '');
    search.value = exact.dataset.terms ?? '';
  }
  search?.addEventListener('input', filter);
  filter();
}
