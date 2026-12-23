import { societyContext, showSocietyTemporarily } from './society-filter';
import type { SocietyFilter } from './society';
interface ReturnView {
  build: string | undefined;
  section: string;
  source: string;
  scroll: number;
  age: string | undefined;
  category: string | undefined;
  saved: SocietyFilter;
  current: unknown;
}
const root = document.documentElement;
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-source-use-link]')];
for (const link of links) {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
    const section = link.closest('section.block')?.id;
    const source = link.dataset.sourceUseLink;
    if (!section || !source) return;
    const view: ReturnView = {
      build: root.dataset.build,
      section,
      source,
      scroll: window.scrollY,
      age: root.dataset.ageGroup,
      category: root.dataset.category,
      ...societyContext(),
    };
    history.replaceState({ ...(history.state as object | null), valviaSourceReturn: view }, '');
  });
}
window.addEventListener('pageshow', () => {
  const state: unknown = history.state;
  if (!state || typeof state !== 'object' || !('valviaSourceReturn' in state)) return;
  const view = state.valviaSourceReturn as ReturnView | undefined;
  if (
    !view ||
    view.build !== root.dataset.build ||
    view.age !== root.dataset.ageGroup ||
    view.category !== root.dataset.category ||
    view.saved !== societyContext().saved
  )
    return;
  const link = links.find(
    (candidate) =>
      candidate.dataset.sourceUseLink === view.source && candidate.closest('section.block')?.id === view.section,
  );
  if (!link) return;
  if (view.current === 'all' || view.current === 'ase' || view.current === 'esc') showSocietyTemporarily(view.current);
  const chip = link.closest('details');
  if (chip) chip.open = true;
  requestAnimationFrame(() => {
    if (link.getClientRects().length === 0) return;
    window.scrollTo(0, view.scroll);
    link.focus({ preventScroll: true });
  });
  const next = { ...state };
  delete next.valviaSourceReturn;
  history.replaceState(next, '');
});
