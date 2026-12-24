import { societyContext, showSocietyTemporarily } from './society-filter';
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-measure-reference]')];
const build = document.documentElement.dataset.build;
for (const link of links)
  link.addEventListener('click', (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    history.replaceState(
      {
        ...(history.state as object | null),
        valviaMeasureReturn: { key: link.dataset.measureReference, build, scroll: window.scrollY, ...societyContext() },
      },
      '',
    );
  });
window.addEventListener('pageshow', () => {
  const state: unknown = history.state;
  if (!state || typeof state !== 'object' || !('valviaMeasureReturn' in state)) return;
  const raw = state.valviaMeasureReturn;
  if (!raw || typeof raw !== 'object' || !('key' in raw) || !('build' in raw) || raw.build !== build) return;
  const link = links.find((l) => l.dataset.measureReference === raw.key);
  if (!link) return;
  if (
    'saved' in raw &&
    raw.saved === societyContext().saved &&
    'current' in raw &&
    (raw.current === 'all' || raw.current === 'esc' || raw.current === 'ase')
  )
    showSocietyTemporarily(raw.current);
  for (let parent = link.parentElement; parent; parent = parent.parentElement)
    if (parent instanceof HTMLDetailsElement) parent.open = true;
  requestAnimationFrame(() => {
    if (!link.getClientRects().length) return;
    if ('scroll' in raw && typeof raw.scroll === 'number' && Number.isFinite(raw.scroll))
      window.scrollTo(0, raw.scroll);
    link.focus({ preventScroll: true });
  });
  const next = { ...state };
  delete next.valviaMeasureReturn;
  history.replaceState(next, '');
});
const back = document.querySelector<HTMLAnchorElement>('[data-return-reference]');
const from = new URL(location.href).searchParams.getAll('from');
const target =
  from.length === 1
    ? [...document.querySelectorAll<HTMLAnchorElement>('[data-related-reference]')].find(
        (l) => l.dataset.relatedReference === from[0],
      )
    : undefined;
if (back && target) {
  back.href = target.href;
  back.hidden = false;
  back.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    try {
      const prior = new URL(document.referrer);
      const expected = new URL(target.href);
      if (prior.origin === expected.origin && prior.pathname === expected.pathname && history.length > 1) {
        event.preventDefault();
        history.back();
      }
    } catch {
      /* canonical anchor fallback */
    }
  });
}
