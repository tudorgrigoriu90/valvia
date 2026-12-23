/** The selected-row layout uses the original table cells. No measurements are duplicated or stored. */
for (const view of document.querySelectorAll<HTMLElement>('[data-catalogue-row-view]')) {
  const select = view.querySelector<HTMLSelectElement>('[data-row-view-select]');
  const controls = view.querySelector<HTMLElement>('[data-row-view-controls]');
  const all = view.querySelector<HTMLButtonElement>('[data-row-view-all]');
  const status = view.querySelector<HTMLElement>('[data-row-view-status]');
  const table = view.querySelector<HTMLTableElement>('table.catalogue-table');
  const scroller = view.querySelector<HTMLElement>('.table-scroll');
  if (select === null || controls === null || all === null || status === null || table === null || scroller === null)
    continue;
  const rows = [...table.querySelectorAll<HTMLTableRowElement>('tbody tr[id]')];
  const sections = [...table.tBodies];
  let selected = '';

  const render = (rowId: string): void => {
    const row = rows.find((candidate) => candidate.id === rowId);
    selected = row?.id ?? '';
    select.value = selected;
    view.toggleAttribute('data-selected-row-view', row !== undefined);
    for (const candidate of rows)
      candidate.toggleAttribute('data-row-view-hidden', row !== undefined && candidate !== row);
    for (const section of sections)
      section.toggleAttribute('data-row-view-hidden', row !== undefined && !section.contains(row));
    all.hidden = row === undefined;
    status.textContent =
      row === undefined
        ? 'Showing all sizes and settings.'
        : `Showing ${select.selectedOptions.item(0)?.text.trim() ?? 'selected row'}.`;
    for (const cell of table.querySelectorAll<HTMLTableCellElement>('td[data-provenance-ref]')) {
      if (row?.contains(cell) === true) cell.setAttribute('aria-describedby', cell.dataset.provenanceRef ?? '');
      else cell.removeAttribute('aria-describedby');
    }
    scroller.scrollLeft = 0;
  };

  const update = (rowId: string): void => {
    // Fail closed on any invalid state. The adult applicability wrapper also gates every control and cell.
    if (document.documentElement.dataset.ageGroup !== 'adult') return;
    render(rowId);
    const url = new URL(location.href);
    url.hash = selected;
    if (url.href !== location.href) history.pushState(history.state, '', url);
    document.dispatchEvent(new CustomEvent('valvia:row-selection', { detail: selected }));
  };

  select.addEventListener('change', () => {
    update(select.value);
  });
  all.addEventListener('click', () => {
    update('');
    select.focus();
  });
  const onNavigation = (): void => {
    if (selected !== '' && location.hash !== `#${selected}`) {
      render('');
      // A native fragment jump may have run before this previously hidden row became visible.
      const target = rows.find((row) => location.hash === `#${row.id}`);
      if (target !== undefined && document.documentElement.dataset.ageGroup === 'adult') target.scrollIntoView();
    }
  };
  window.addEventListener('hashchange', onNavigation);
  window.addEventListener('popstate', onNavigation);
  window.addEventListener('pageshow', onNavigation);
  // Retain full-table navigation after the population changes; no previous row view is restored.
  new MutationObserver(() => {
    if (document.documentElement.dataset.ageGroup !== 'adult' && selected !== '') render('');
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-age-group'] });
  controls.hidden = false;
}

export {};
