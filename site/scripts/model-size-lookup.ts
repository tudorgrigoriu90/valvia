const panel = document.querySelector<HTMLElement>('[data-model-size-lookup]');
const table = document.querySelector<HTMLTableElement>('.catalogue-table');
const message = panel?.querySelector<HTMLElement>('[data-model-size-status]');
const list = panel?.querySelector<HTMLElement>('[data-model-size-rows]');
const showAll = panel?.querySelector<HTMLButtonElement>('[data-model-size-all]');
if (panel && table && message && list && showAll) {
  const pairs = (panel.dataset.sizeIndex ?? '').split(';').map((pair) => pair.split('='));
  const render = () => {
    const args = new URL(location.href).searchParams.getAll('size');
    for (const node of table.querySelectorAll('[data-size-lookup-hidden]'))
      node.removeAttribute('data-size-lookup-hidden');
    list.replaceChildren();
    panel.hidden = args.length === 0;
    table.closest('section')?.toggleAttribute('data-size-lookup-active', args.length > 0);
    if (!args.length) return;
    const size = args[0];
    const valid = args.length === 1 && /^\d+$/.test(size ?? '');
    const ids = valid ? pairs.filter(([value]) => value === size).map(([, id]) => id) : [];
    const rows = [...table.querySelectorAll<HTMLTableRowElement>('tbody tr[id]')];
    const matched = rows.filter((row) => ids.includes(row.id));
    const hash = location.hash.slice(1);
    const conflict = hash.startsWith('size-') && !matched.some((row) => row.id === hash);
    const available = matched.length > 0 && !conflict;
    message.textContent = available
      ? `Exact ${size ?? ''} mm: ${String(matched.length)} ${matched.length === 1 ? 'row' : 'rows'}. Choose the original setting and cohort; no alternatives substituted.`
      : 'Requested size or row is unavailable or conflicts. No substitute has been assumed.';
    for (const row of rows) row.toggleAttribute('data-size-lookup-hidden', !available || !matched.includes(row));
    for (const body of table.tBodies)
      body.toggleAttribute('data-size-lookup-hidden', !available || !matched.some((row) => body.contains(row)));
    for (const row of available ? matched : []) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#' + row.id;
      link.textContent = row.querySelector('th')?.textContent.trim().replace(/\s+/g, ' ') ?? row.id;
      const group = row.closest('tbody')?.querySelector('.catalogue-section th')?.textContent.trim();
      if (group) link.append(' · ' + group);
      item.append(link);
      list.append(item);
    }
  };
  showAll.addEventListener('click', () => {
    const url = new URL(location.href);
    url.searchParams.delete('size');
    history.pushState(history.state, '', url);
    render();
  });
  window.addEventListener('hashchange', render);
  window.addEventListener('popstate', render);
  render();
}
export {};
