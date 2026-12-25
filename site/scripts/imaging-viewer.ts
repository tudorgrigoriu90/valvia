/** Private review viewer: exact frame selection and transient schematic zoom. */
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) {
  const buttons = [...viewer.querySelectorAll<HTMLButtonElement>('[data-frame]')];
  const modes = [...viewer.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const panels = [...viewer.querySelectorAll<HTMLElement>('[data-panel]')];
  const image = viewer.querySelector<SVGImageElement>('[data-frame-image]');
  const canvas = viewer.querySelector<SVGSVGElement>('[data-art-canvas]');
  const message = viewer.querySelector<HTMLElement>('[data-view-status]');
  const stage = viewer.querySelector<HTMLElement>('[data-art-stage]');
  let zoom = 1;
  let teaching = false;
  let currentMode = 'explore';
  let currentFrame: string | undefined;
  let draftStructure: string | undefined;
  let missingStructure = false;
  const draftGroups = [...viewer.querySelectorAll<SVGElement>('[data-draft-label-frame]')];
  const labelExists = (structure: string | undefined, frame: string | undefined) =>
    !!structure &&
    draftGroups.some(
      (g) =>
        g.dataset.draftLabelFrame === frame &&
        [...g.querySelectorAll<SVGElement>('[data-draft-label]')].some((l) => l.dataset.draftLabel === structure),
    );
  function writeDraftState(url: URL) {
    if (teaching) url.searchParams.set('teaching', '1');
    else url.searchParams.delete('teaching');
    if (draftStructure) url.searchParams.set('draft-structure', draftStructure);
    else url.searchParams.delete('draft-structure');
  }
  function saveDraftState() {
    const url = new URL(location.href);
    writeDraftState(url);
    history.pushState(null, '', url);
  }
  const teachingToggle = viewer.querySelector<HTMLButtonElement>('[data-draft-label-toggle]');
  function updateTeaching() {
    const groups = draftGroups;
    const hasLabels = groups.some(
      (g) => g.dataset.draftLabelFrame === currentFrame && g.querySelector('[data-draft-label]'),
    );
    const active = teaching && currentMode === 'explore';
    groups.forEach((g) => {
      const hidden = !active || g.dataset.draftLabelFrame !== currentFrame;
      g.toggleAttribute('data-draft-label-hidden', hidden);
      g.classList.toggle('callout-hidden', hidden);
    });
    viewer?.querySelectorAll<HTMLElement>('[data-draft-label-legend]').forEach((l) => {
      l.hidden = !active || !hasLabels || l.dataset.draftLabelLegend !== currentFrame;
    });
    const empty = viewer?.querySelector<HTMLElement>('[data-draft-label-empty]');
    if (empty) empty.hidden = !active || hasLabels;
    teachingToggle?.setAttribute('aria-pressed', String(teaching));
    viewer?.toggleAttribute('data-draft-teaching-active', active);
    groups.forEach((g) => {
      g.querySelectorAll<SVGElement>('[data-draft-label]').forEach((l) => {
        l.toggleAttribute(
          'data-draft-selected',
          active && l.dataset.draftLabel === draftStructure && g.dataset.draftLabelFrame === currentFrame,
        );
        l.toggleAttribute('data-draft-muted', active && !!draftStructure && l.dataset.draftLabel !== draftStructure);
        l.classList.toggle('callout-muted', l.hasAttribute('data-draft-muted'));
        l.classList.toggle('callout-selected', l.hasAttribute('data-draft-selected'));
      });
    });
    viewer?.querySelectorAll<HTMLButtonElement>('[data-draft-select-structure]').forEach((b) => {
      b.setAttribute('aria-pressed', String(active && b.dataset.draftSelectStructure === draftStructure));
    });
    const status = viewer?.querySelector<HTMLElement>('[data-draft-structure-status]');
    if (status)
      status.textContent =
        active && missingStructure
          ? 'Requested structure has no candidate label on this exact frame. No highlight inferred.'
          : active && draftStructure
            ? 'One proposed teaching callout selected.'
            : ' ';
  }
  teachingToggle?.addEventListener('click', () => {
    teaching = !teaching;
    if (!teaching) {
      draftStructure = undefined;
      missingStructure = false;
    }
    updateTeaching();
    saveDraftState();
  });
  viewer.querySelectorAll<HTMLButtonElement>('[data-draft-select-structure]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.draftSelectStructure;
      if (!teaching || currentMode !== 'explore' || !labelExists(id, currentFrame)) return;
      draftStructure = id;
      missingStructure = false;
      updateTeaching();
      saveDraftState();
    });
  });
  viewer.querySelector('[data-draft-structure-clear]')?.addEventListener('click', () => {
    draftStructure = undefined;
    missingStructure = false;
    updateTeaching();
    saveDraftState();
  });
  const updateZoom = () => {
    if (canvas) canvas.style.width = `${String(zoom * 100)}%`;
  };
  function frame(id: string | undefined, write: boolean) {
    const selected = buttons.find((b) => b.dataset.frame === id);
    viewer?.querySelectorAll<HTMLElement>('[data-candidate-frame]').forEach((panel) => {
      panel.hidden = !selected || panel.dataset.candidateFrame !== selected.dataset.frame;
    });
    viewer?.querySelectorAll<HTMLElement>('[data-candidate-figure-empty]').forEach((empty) => {
      empty.hidden =
        !!selected && !!empty.dataset.candidateFigureEmpty?.split(',').includes(selected.dataset.frame ?? '');
    });
    currentFrame = undefined;
    updateTeaching();
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === selected));
    if (!selected || !image) {
      if (canvas) canvas.setAttribute('hidden', '');
      viewer?.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: undefined } }));
      viewer?.querySelectorAll<HTMLAnchorElement>('[data-method-frames]').forEach((link) => {
        link.hidden = true;
      });
      viewer?.querySelectorAll<HTMLElement>('[data-method-hold]').forEach((hold) => {
        hold.hidden = false;
      });
      if (message) message.textContent = 'Requested frame unavailable. Choose a listed frame.';
      return;
    }
    const box = selected.dataset.viewBox?.split(' ').map(Number) ?? [];
    if (
      !canvas ||
      box.length !== 4 ||
      box.some((n) => !Number.isFinite(n)) ||
      (box[2] ?? 0) <= 0 ||
      (box[3] ?? 0) <= 0
    ) {
      canvas?.setAttribute('hidden', '');
      viewer?.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: undefined } }));
      if (message) message.textContent = 'Requested frame coordinates unavailable.';
      return;
    }
    currentFrame = selected.dataset.frame;
    if (draftStructure && !labelExists(draftStructure, currentFrame)) {
      draftStructure = undefined;
      missingStructure = true;
    }
    updateTeaching();
    canvas.removeAttribute('hidden');
    canvas.setAttribute('viewBox', box.join(' '));
    canvas.setAttribute('aria-label', selected.dataset.alt ?? 'Illustrated anatomy frame');
    image.setAttribute('href', selected.dataset.asset ?? '');
    for (const [i, name] of ['x', 'y', 'width', 'height'].entries()) image.setAttribute(name, String(box[i]));
    viewer?.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: selected.dataset.frame } }));
    if (message) message.textContent = String(id) + ' · ' + selected.textContent.trim();
    zoom = 1;
    updateZoom();
    viewer?.querySelectorAll<HTMLAnchorElement>('[data-method-frames]').forEach((link) => {
      const valid = !!id && link.dataset.methodFrames?.split(',').includes(id);
      link.hidden = !valid;
      if (valid && link.dataset.methodUrl) link.href = link.dataset.methodUrl + '?fromview=' + id;
    });
    viewer?.querySelectorAll<HTMLElement>('[data-method-hold]').forEach((hold) => {
      hold.hidden = !!id && !!hold.dataset.methodHold?.split(',').includes(id);
    });
    if (write) {
      const url = new URL(location.href);
      if (id) url.searchParams.set('frame', id);
      writeDraftState(url);
      history.pushState(null, '', url);
    }
  }
  function mode(id: string, write: boolean) {
    const selected = modes.find((b) => b.dataset.mode === id);
    if (!selected) return;
    currentMode = id;
    updateTeaching();
    viewer?.dispatchEvent(new CustomEvent('imagingmodechange', { detail: { mode: id } }));
    modes.forEach((b) => {
      b.setAttribute('aria-pressed', String(b === selected));
    });
    panels.forEach((p) => {
      p.hidden = p.dataset.panel !== id;
    });
    if (write) {
      const url = new URL(location.href);
      url.searchParams.set('mode', id);
      history.pushState(null, '', url);
    }
  }
  function restore() {
    const query = new URLSearchParams(location.search);
    const structure = query.getAll('draft-structure');
    const teach = query.getAll('teaching');
    teaching = (teach.length === 1 && teach[0] === '1') || structure.length > 0;
    missingStructure = structure.length > 1;
    draftStructure = structure.length === 1 ? structure[0] : undefined;
    const requested = query.getAll('frame');
    frame(requested.length > 1 ? 'invalid' : (requested[0] ?? viewer?.dataset.defaultFrame), false);
    const modeRequested = query.getAll('mode');
    const requestedMode = modeRequested.length === 1 ? modeRequested[0] : undefined;
    mode(modes.some((b) => b.dataset.mode === requestedMode) ? (requestedMode ?? 'explore') : 'explore', false);
  }
  for (const b of buttons)
    b.addEventListener('click', () => {
      frame(b.dataset.frame, true);
    });
  for (const b of modes)
    b.addEventListener('click', () => {
      mode(b.dataset.mode ?? 'explore', true);
    });
  viewer.querySelectorAll<HTMLButtonElement>('[data-zoom]').forEach((b) => {
    b.addEventListener('click', () => {
      zoom =
        b.dataset.zoom === 'in' ? Math.min(3, zoom + 0.25) : b.dataset.zoom === 'out' ? Math.max(1, zoom - 0.25) : 1;
      updateZoom();
    });
  });
  viewer.querySelector<HTMLButtonElement>('[data-fullscreen]')?.addEventListener('click', () => {
    if (stage?.requestFullscreen) {
      void stage.requestFullscreen().catch(() => {
        if (message) message.textContent = 'Fullscreen unavailable in this browser.';
      });
    }
  });
  addEventListener('popstate', restore);
  restore();
}

export {};
