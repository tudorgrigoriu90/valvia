/** Reflect live overflow, including after a society, population or row-view change. */
const refreshers: (() => void)[] = [];
for (const frame of document.querySelectorAll<HTMLElement>('[data-table-frame]')) {
  const scroller = frame.querySelector<HTMLElement>('.table-scroll');
  const table = scroller?.querySelector('table') ?? null;
  const hint = frame.querySelector<HTMLElement>('[data-table-scroll-hint]');
  if (scroller === null || table === null || hint === null) continue;
  const refresh = (): void => {
    const more = scroller.clientWidth > 0 && scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > 2;
    hint.hidden = !more;
    frame.toggleAttribute('data-table-overflow-end', more);
    if (more) scroller.setAttribute('aria-describedby', hint.id);
    else scroller.removeAttribute('aria-describedby');
  };
  refreshers.push(refresh);
  scroller.addEventListener('scroll', refresh, { passive: true });
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(refresh);
    observer.observe(scroller);
    observer.observe(table);
  }
  refresh();
}
const refreshAll = (): void => {
  for (const refresh of refreshers) refresh();
};
window.addEventListener('resize', refreshAll);
window.addEventListener('pageshow', refreshAll);
document.addEventListener('valvia:row-selection', refreshAll);
new MutationObserver(refreshAll).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ['data-society', 'data-age-group', 'data-category'],
});

export {};
