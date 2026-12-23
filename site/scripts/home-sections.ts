/** Home state is device-only; deliberate summary toggles are the sole preference writes. */
import { withBase } from '../../core/site/base-path';
type Kind = 'references' | 'atlas';
interface SectionState {
  references: boolean;
  atlas: boolean;
}
interface HomeHistory {
  sections: SectionState;
  card?: string | undefined;
  scroll?: number;
}
const KEY = 'valvia.home.sections.v1';
export function parseHomeState(raw: unknown): SectionState {
  const value = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  return { references: value.references === true, atlas: value.atlas === true };
}
function readPreference(): SectionState {
  try {
    return parseHomeState(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return parseHomeState(null);
  }
}
function writePreference(state: SectionState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* Device storage may be unavailable. */
  }
}
const root = document.documentElement;
if (root.hasAttribute('data-home')) {
  const sections = new Map<Kind, HTMLDetailsElement>();
  for (const kind of ['references', 'atlas'] as const) {
    const section = document.querySelector<HTMLDetailsElement>(`[data-home-section="${kind}"]`);
    if (section) sections.set(kind, section);
  }
  const eligible = (section: HTMLElement): boolean => {
    const category = root.dataset.category ?? 'adult';
    const age = root.dataset.ageGroup ?? 'unknown';
    return (
      (!section.dataset.categories || section.dataset.categories.split(' ').includes(category)) &&
      (!section.dataset.ageContent || section.dataset.ageContent === age)
    );
  };
  const existingHistory = (): Record<string, unknown> => {
    const state: unknown = history.state;
    return state && typeof state === 'object' && !Array.isArray(state) ? (state as Record<string, unknown>) : {};
  };
  const historyData = (): HomeHistory | undefined => {
    const from = existingHistory().valviaHome;
    if (from && typeof from === 'object' && 'sections' in from) return from as HomeHistory;
    return undefined;
  };
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const restoring = navigation?.type === 'back_forward' ? historyData() : undefined;
  let preferences = readPreference();
  const actual = (): SectionState => ({
    references: sections.get('references')?.open ?? preferences.references,
    atlas: sections.get('atlas')?.open ?? preferences.atlas,
  });
  const remember = (extras: Omit<HomeHistory, 'sections'> = {}): void => {
    try {
      history.replaceState(
        { ...existingHistory(), valviaHome: { ...historyData(), sections: actual(), ...extras } },
        '',
      );
    } catch {
      /* History is optional under restricted browser conditions. */
    }
  };
  const setSections = (state: SectionState): void => {
    for (const [kind, section] of sections) section.open = state[kind];
  };
  setSections(restoring ? parseHomeState(restoring.sections) : preferences);
  for (const [kind, section] of sections) {
    const summary = section.querySelector<HTMLElement>('summary');
    summary?.addEventListener('click', (event) => {
      // The native click is also synthesised for keyboard Enter/Space. Read the resulting state after default action.
      if (!event.isTrusted) return;
      preferences = { ...preferences, [kind]: !section.open };
      writePreference(preferences);
      requestAnimationFrame(() => {
        remember({ card: undefined });
      });
    });
    section.addEventListener('click', (event) => {
      const anchor =
        event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a.category-card') : null;
      if (anchor && !event.defaultPrevented) {
        remember({ card: anchor.id, scroll: window.scrollY });
      }
    });
  }
  document.querySelector('[data-search-compact]')?.addEventListener('click', (event) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null;
    if (link) remember({ card: undefined });
  });
  let priorFocus: HTMLElement | null = null;
  document.addEventListener('focusin', (event) => {
    if (event.target instanceof HTMLElement) priorFocus = event.target;
  });
  document.addEventListener('valvia:contextchange', () => {
    const owner = priorFocus?.closest<HTMLDetailsElement>('[data-home-section]');
    if (owner && (!eligible(owner) || priorFocus?.getClientRects().length === 0)) {
      const target = eligible(owner)
        ? owner.querySelector<HTMLElement>('summary')
        : sections.get('references')?.querySelector<HTMLElement>('summary');
      if (document.activeElement === priorFocus || document.activeElement === document.body)
        target?.focus({ preventScroll: true });
    }
  });
  function focusAndScroll(target: HTMLElement) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
  }
  function recoverHash(): boolean {
    let fragment = location.hash.slice(1);
    try {
      fragment = decodeURIComponent(fragment);
    } catch {
      /* Keep malformed anchors literal. */
    }
    if (fragment === 'saved-heading') {
      location.replace(withBase(root.dataset.base ?? '/', 'saved/#saved-heading'));
      return true;
    }
    const target = document.getElementById(fragment);
    const section = target?.closest<HTMLDetailsElement>('[data-home-section]');
    if (target && section && !eligible(section)) {
      const summary = sections.get('references')?.querySelector<HTMLElement>('summary');
      if (summary)
        requestAnimationFrame(() => {
          focusAndScroll(summary);
        });
      return true;
    }
    if (target && section && eligible(section)) {
      section.open = true;
      const destination =
        target.getClientRects().length === 0 ? section.querySelector('summary') : (target.closest('summary') ?? target);
      if (destination instanceof HTMLElement) {
        if (!destination.hasAttribute('tabindex') && !destination.matches('summary,a,button'))
          destination.tabIndex = -1;
        requestAnimationFrame(() => {
          focusAndScroll(destination);
        });
      }
      remember({ card: undefined });
      return true;
    }
    return false;
  }
  const recovered = restoring?.card ? false : recoverHash();
  document.addEventListener('valvia:home-browse', () => {
    const refs = sections.get('references');
    if (refs) {
      refs.open = true;
      const summary = refs.querySelector<HTMLElement>('summary');
      if (summary)
        requestAnimationFrame(() => {
          focusAndScroll(summary);
        });
      remember();
    }
  });
  window.addEventListener('hashchange', recoverHash);
  window.addEventListener('popstate', () => {
    const data = historyData();
    if (data) setSections(parseHomeState(data.sections));
    recoverHash();
  });
  window.addEventListener('pagehide', () => {
    remember({ scroll: window.scrollY });
  });
  if (!recovered && restoring) {
    requestAnimationFrame(() => {
      if (typeof restoring.scroll === 'number') window.scrollTo(0, restoring.scroll);
      const card = restoring.card ? document.getElementById(restoring.card) : null;
      if (card?.getClientRects().length) card.focus({ preventScroll: true });
    });
  }
  // Native bfcache preserves its actual history entry. Avoid replacing it with newer global preferences.
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    const card = historyData()?.card;
    const target = card ? document.getElementById(card) : null;
    if (target?.getClientRects().length) target.focus({ preventScroll: true });
    else recoverHash();
  });
  remember();
  const header = document.querySelector<HTMLElement>('.site-header--home');
  if (header) {
    const measure = (): void => {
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
    new ResizeObserver(measure).observe(header);
    window.addEventListener('resize', measure);
    window.visualViewport?.addEventListener('resize', measure);
    measure();
  }
}
