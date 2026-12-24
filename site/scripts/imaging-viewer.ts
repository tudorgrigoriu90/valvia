/** Private review viewer: exact frame selection and transient schematic zoom. */
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) {
  const buttons = [...viewer.querySelectorAll<HTMLButtonElement>('[data-frame]')];
  const modes = [...viewer.querySelectorAll<HTMLButtonElement>('[data-mode]')];
  const panels = [...viewer.querySelectorAll<HTMLElement>('[data-panel]')];
  const image = viewer.querySelector<HTMLImageElement>('[data-frame-image]');
  const message = viewer.querySelector<HTMLElement>('[data-view-status]');
  const stage = viewer.querySelector<HTMLElement>('[data-art-stage]');
  let zoom = 1;
  const updateZoom = () => {
    if (image) image.style.width = `${String(zoom * 100)}%`;
  };
  function frame(id: string | undefined, write: boolean) {
    const selected = buttons.find((b) => b.dataset.frame === id);
    for (const b of buttons) b.setAttribute('aria-pressed', String(b === selected));
    viewer?.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: selected?.dataset.frame } }));
    if (!selected || !image) {
      if (image) image.hidden = true;
      viewer?.querySelectorAll<HTMLAnchorElement>('[data-method-frames]').forEach((link) => {
        link.hidden = true;
      });
      viewer?.querySelectorAll<HTMLElement>('[data-method-hold]').forEach((hold) => {
        hold.hidden = false;
      });
      if (message) message.textContent = 'Requested frame unavailable. Choose a listed frame.';
      return;
    }
    image.hidden = false;
    image.src = selected.dataset.asset ?? '';
    image.alt = selected.dataset.alt ?? '';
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
      history.pushState(null, '', url);
    }
  }
  function mode(id: string, write: boolean) {
    const selected = modes.find((b) => b.dataset.mode === id);
    if (!selected) return;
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
