/** Exact static row navigation. No clinical input, interpolation or calculation. */
for (const view of document.querySelectorAll<HTMLElement>('[data-reference-row-view]')) {
  const select = view.querySelector<HTMLSelectElement>('[data-reference-row-select]');
  const controls = view.querySelector<HTMLElement>('[data-reference-row-controls]');
  const all = view.querySelector<HTMLButtonElement>('[data-reference-row-all]');
  if (!select || !controls || !all) continue;
  const rows = [...view.querySelectorAll<HTMLElement>('[data-reference-row]')];
  const render = (id: string): void => {
    const row = rows.find((candidate) => candidate.id === id);
    select.value = row?.id ?? '';
    for (const candidate of rows)
      candidate.toggleAttribute('data-reference-row-hidden', row !== undefined && candidate !== row);
    all.hidden = row === undefined;
  };
  const recover = (): void => {
    try {
      render(decodeURIComponent(location.hash.slice(1)));
    } catch {
      render('');
    }
  };
  const move = (id: string): void => {
    render(id);
    const url = new URL(location.href);
    url.hash = id === '' ? (view.closest('section')?.id ?? '') : id;
    if (url.href !== location.href) history.pushState(history.state, '', url);
  };
  select.addEventListener('change', () => {
    move(select.value);
  });
  all.addEventListener('click', () => {
    move('');
    select.focus();
  });
  window.addEventListener('hashchange', recover);
  window.addEventListener('popstate', recover);
  window.addEventListener('pageshow', recover);
  controls.hidden = false;
  recover();
}
export {};
