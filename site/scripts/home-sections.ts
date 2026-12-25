import { withBase } from '../../core/site/base-path';
import { HOME_SECTIONS, type HomeKey } from '../../core/site/home-registry';
import {
  mountAtlas,
  readEntry,
  writeEntry,
  fragmentId,
  revealAncestors,
  focusVisible,
  restorePosition,
  ownScrollRestoration,
  resetFreshScroll,
} from './atlas-browser';
type SectionState = Record<HomeKey, boolean>;
const keys = HOME_SECTIONS.map((s) => s.key);
export function parseHomeState(raw: unknown): SectionState {
  const value = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return Object.fromEntries(keys.map((key) => [key, value[key] === true])) as SectionState;
}
const root = document.documentElement;
if (root.hasAttribute('data-home')) {
  const sections = new Map<HomeKey, HTMLDetailsElement>();
  for (const key of keys) {
    const section = document.querySelector<HTMLDetailsElement>('[data-home-section="' + key + '"]');
    if (section) sections.set(key, section);
  }
  const header = document.querySelector<HTMLElement>('.site-header--home');
  const measure = () => {
    if (!header) return;
    const height = header.offsetHeight;
    const viewportBottom =
      (window.visualViewport?.height ?? window.innerHeight) + (window.visualViewport?.offsetTop ?? 0);
    const unfixed = window.innerHeight <= 420 || height > window.innerHeight * 0.42;
    header.toggleAttribute('data-header-unfixed', unfixed);
    root.style.setProperty('--home-header-height', unfixed ? '0px' : String(height) + 'px');
    root.style.setProperty(
      '--home-results-height',
      String(Math.max(0, viewportBottom - Math.max(0, header.getBoundingClientRect().bottom) - 12)) + 'px',
    );
  };
  if (header) {
    new ResizeObserver(measure).observe(header);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    measure();
  }
  ownScrollRestoration();
  const key = 'valviaHome';
  let card: string | undefined;
  let pendingWrite: ReturnType<typeof setTimeout> | undefined;
  const actual = (): SectionState =>
    Object.fromEntries(keys.map((kind) => [kind, sections.get(kind)?.open === true])) as SectionState;
  const atlasRoot = document.querySelector<HTMLElement>('[data-atlas-browser="home"]');
  const atlas = atlasRoot
    ? mountAtlas(atlasRoot, () => {
        card = undefined;
        queueRemember();
      })
    : undefined;
  let sectionSnapshot = actual();
  function queueRemember() {
    if (pendingWrite !== undefined) clearTimeout(pendingWrite);
    pendingWrite = setTimeout(remember, 80);
  }
  function remember() {
    if (pendingWrite !== undefined) clearTimeout(pendingWrite);
    pendingWrite = undefined;
    sectionSnapshot = actual();
    writeEntry(key, { sections: sectionSnapshot, card, scroll: window.scrollY, atlas: atlas?.snapshot() });
  }
  function setSections(state: SectionState) {
    for (const [kind, section] of sections) section.open = state[kind];
    sectionSnapshot = actual();
  }
  function recoverHash() {
    const fragment = fragmentId();
    if (fragment === 'saved-heading') {
      location.replace(withBase(root.dataset.base ?? '/', 'saved/#saved-heading'));
      return true;
    }
    const target = document.getElementById(fragment);
    const section = target?.closest<HTMLDetailsElement>('[data-home-section]');
    if (!target || !section) return false;
    section.open = true;
    atlas?.reveal(target);
    revealAncestors(target);
    const destination =
      target instanceof HTMLDetailsElement
        ? target.querySelector<HTMLElement>('summary')
        : (target.closest<HTMLElement>('summary') ?? target);
    requestAnimationFrame(() => {
      measure();
      if (destination?.getClientRects().length) focusVisible(destination, true);
      else {
        const summary = section.querySelector<HTMLElement>('summary');
        if (summary) focusVisible(summary, true);
      }
    });
    return true;
  }
  function restore() {
    const data = readEntry(key);
    setSections(parseHomeState(data.sections));
    atlas?.restore(data.atlas);
    card = typeof data.card === 'string' ? data.card : undefined;
    if (data.sections) {
      const target = card ? document.getElementById(card) : null;
      if (target && !target.getClientRects().length && !atlasRoot?.contains(target)) revealAncestors(target);
      measure();
      const fallback =
        target?.closest<HTMLDetailsElement>('[data-home-section]')?.querySelector<HTMLElement>('summary') ??
        document.querySelector<HTMLElement>('main');
      restorePosition(data.scroll, card, fallback);
    } else recoverHash();
  }
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (navigation?.type === 'back_forward') restore();
  else {
    setSections(parseHomeState(null));
    atlas?.restore(null);
    const recovered = recoverHash();
    if (!recovered && new URLSearchParams(location.search).has('target')) {
      const explorer = sections.get('valve-interaction-explorer');
      if (explorer) explorer.open = true;
    }
    if (!recovered) resetFreshScroll();
  }
  for (const section of sections.values()) {
    section.addEventListener('toggle', () => {
      if (JSON.stringify(actual()) !== JSON.stringify(sectionSnapshot)) {
        card = undefined;
        remember();
      }
    });
    section.addEventListener('click', (event) => {
      const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[id]') : null;
      if (anchor && !event.defaultPrevented) {
        card = anchor.id;
        remember();
      }
    });
  }
  document.querySelector('[data-search-compact]')?.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('a')) {
      card = undefined;
      remember();
    }
  });
  let priorFocus: HTMLElement | null = null;
  document.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLElement) priorFocus = event.target;
  });
  document.addEventListener('valvia:contextchange', () => {
    const owner = priorFocus?.closest<HTMLDetailsElement>('[data-home-section]');
    if (
      owner &&
      priorFocus?.getClientRects().length === 0 &&
      (document.activeElement === priorFocus || document.activeElement === document.body)
    )
      owner.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true });
  });
  document.addEventListener('valvia:home-browse', () => {
    const refs = sections.get('references');
    if (!refs) return;
    refs.open = true;
    card = undefined;
    remember();
    requestAnimationFrame(() => {
      const summary = refs.querySelector<HTMLElement>('summary');
      if (summary) focusVisible(summary, true);
    });
  });
  let traversed = false;
  window.addEventListener('popstate', () => {
    traversed = true;
    if (pendingWrite !== undefined) clearTimeout(pendingWrite);
    pendingWrite = undefined;
    restore();
    setTimeout(() => {
      traversed = false;
    }, 0);
  });
  window.addEventListener('hashchange', () => {
    if (!traversed) {
      card = undefined;
      recoverHash();
      remember();
    }
  });
  window.addEventListener('scroll', queueRemember, { passive: true });
  window.addEventListener('pagehide', remember);
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    const target = card ? document.getElementById(card) : null;
    if (target?.getClientRects().length && document.activeElement === document.body) focusVisible(target);
    measure();
  });
  remember();
}
