/**
 * Follow stable public links without silently overriding the user's source or population context.
 * Never remove an age or modality gate. Source overrides apply to this document only.
 */
import type { Category } from '../../core/population/category';
import { isCategory } from '../../core/population/category';
import { selectContext } from './category-switch';
import { type SocietyFilter } from './society';
import { restoreSociety, showSocietyTemporarily, societyContext } from './society-filter';

type Age = 'adult' | 'paediatric' | 'unknown';
interface LinkContext {
  age: Age;
  view: Category;
  society: SocietyFilter;
}

const ageLabels: Record<Age, string> = { adult: 'Adults', paediatric: 'Children', unknown: 'Population not confirmed' };
const viewLabels: Record<Category, string> = {
  adult: 'Adults',
  paediatric: 'Children',
  TEE: 'TEE',
  stress: 'Stress echo',
};
const societyLabels: Record<SocietyFilter, string> = { all: 'All sources', esc: 'ESC/EACVI', ase: 'ASE' };

function context(): LinkContext {
  const { ageGroup, category } = document.documentElement.dataset;
  return {
    age: ageGroup === 'adult' || ageGroup === 'paediatric' ? ageGroup : 'unknown',
    view: isCategory(category) ? category : 'adult',
    society: societyContext().current,
  };
}

function candidates(target: HTMLElement): HTMLElement[] {
  // A parameter row can survive its own CSS filters while all its value spans are hidden.
  // Inspect the exact row rather than treating a visible header/empty cell as a matching value.
  const values = target.matches('tr, .threshold-list li')
    ? Array.from(target.querySelectorAll<HTMLElement>('.value'))
    : [];
  return values.length === 0 ? [target] : values;
}

function allowed(candidate: HTMLElement, state: LinkContext, checkSociety = true): boolean {
  for (let element: HTMLElement | null = candidate; element !== null; element = element.parentElement) {
    for (const restriction of [element.dataset.ageScope, element.dataset.ageContent]) {
      if (
        restriction !== undefined &&
        restriction !== 'both' &&
        !(restriction === state.age && state.age !== 'unknown')
      )
        return false;
    }
    const views = element.dataset.categories ?? element.dataset.valueCategory;
    if (views !== undefined && !views.split(' ').includes(state.view)) return false;
    if (
      checkSociety &&
      state.society !== 'all' &&
      element.matches('.value, section[data-societies], li[data-societies], tr[data-societies]')
    ) {
      if (!(element.dataset.societies ?? '').split(' ').includes(state.society)) return false;
    }
  }
  return true;
}

function validContexts(items: HTMLElement[], society: SocietyFilter): LinkContext[] {
  const options: LinkContext[] = [];
  for (const age of ['adult', 'paediatric'] as const) {
    for (const view of [age, 'TEE', 'stress'] as const) {
      const candidate = { age, view, society };
      if (items.some((item) => allowed(item, candidate))) options.push(candidate);
    }
  }
  return options;
}

let panel: HTMLElement | undefined;
let status: HTMLElement | undefined;
let buttons: HTMLElement | undefined;
let lastTarget: HTMLElement | undefined;

function notice(text: string): void {
  if (panel === undefined) {
    panel = document.createElement('aside');
    panel.className = 'anchor-recovery';
    panel.setAttribute('aria-label', 'Shared link context');
    panel.setAttribute('data-pagefind-ignore', '');
    status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.tabIndex = -1;
    buttons = document.createElement('div');
    buttons.className = 'anchor-recovery__actions';
    panel.append(status, buttons);
    document.querySelector('main > .container')?.prepend(panel);
  }
  panel.hidden = false;
  if (status !== undefined) status.textContent = text;
  buttons?.replaceChildren();
}

function action(label: string, handler: () => void): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', handler);
  buttons?.append(button);
}

function restoreAction(): void {
  const { saved, current } = societyContext();
  if (saved !== current)
    action(`Restore ${societyLabels[saved]}`, () => {
      restoreSociety();
      schedule(true);
    });
}

function focusDestination(target: HTMLElement): void {
  for (let element: HTMLElement | null = target; element !== null; element = element.parentElement) {
    // Genuine citations/footnotes may be in an ordinary disclosure, not a population gate.
    if (element instanceof HTMLDetailsElement) element.open = true;
  }
  if (target.getClientRects().length === 0) return;
  const destination = target.matches('section.block') ? (target.querySelector<HTMLElement>('h2') ?? target) : target;
  if (destination.getClientRects().length === 0) return;
  lastTarget?.removeAttribute('data-shared-link-target');
  target.setAttribute('data-shared-link-target', '');
  lastTarget = target;
  if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
  destination.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
}

function resolve(focus: boolean): void {
  const fragment = location.hash.slice(1);
  let id: string;
  try {
    id = decodeURIComponent(fragment);
  } catch {
    id = fragment;
  }
  if (panel !== undefined) panel.hidden = true;
  if (lastTarget !== undefined && lastTarget.id !== id) {
    lastTarget.removeAttribute('data-shared-link-target');
    lastTarget = undefined;
  }
  if (id === '' || id === 'main' || id === 'on-this-page' || id === 'page-top') {
    const { saved, current } = societyContext();
    if (saved !== current) {
      notice(`Viewing ${societyLabels[current]} temporarily. Your saved source filter is unchanged.`);
      restoreAction();
    }
    if (id === 'page-top' && focus) {
      const heading = document.querySelector<HTMLElement>('main h1');
      if (heading !== null) focusDestination(heading);
    }
    return;
  }
  const target = document.getElementById(id);
  // Home owns its disclosure and legacy saved-link navigation; do not generate clinical recovery or focus twice.
  if (
    document.documentElement.hasAttribute('data-home') &&
    (id === 'saved-heading' || target?.closest('[data-home-section]'))
  )
    return;
  if (target === null) {
    notice(
      'This link’s exact section or row is no longer available. Open the page contents; no replacement has been assumed.',
    );
    const menu = document.getElementById('on-this-page');
    // Footnote IDs include their owning section. Only recover that exact surviving owner,
    // never a different parameter row or a neighbouring size.
    const footnoteOwner = Array.from(document.querySelectorAll<HTMLElement>('section.block[id]'))
      .filter((section) => id.startsWith(section.id + '-fn-'))
      .sort((a, b) => b.id.length - a.id.length)[0];
    const link = document.createElement('a');
    link.href = footnoteOwner === undefined ? (menu === null ? '#page-top' : '#on-this-page') : '#' + footnoteOwner.id;
    link.textContent =
      footnoteOwner === undefined
        ? menu === null
          ? 'Back to page title'
          : 'On this page'
        : 'Open surviving section: ' + (footnoteOwner.querySelector('h2')?.textContent ?? footnoteOwner.id).trim();
    buttons?.append(link);
    restoreAction();
    if (focus) {
      panel?.scrollIntoView({ block: 'start' });
      status?.focus({ preventScroll: true });
    }
    return;
  }
  const state = context();
  const items = candidates(target);
  const scopeMatches = items.some((item) => allowed(item, state, false));
  const matches = items.some((item) => allowed(item, state));
  if (matches) {
    const { saved, current } = societyContext();
    if (saved !== current) {
      notice(`Viewing ${societyLabels[current]} temporarily. Your saved source filter is unchanged.`);
      restoreAction();
    }
    if (focus) focusDestination(target);
    return;
  }
  // Prefer a source-only override, and never let this action change age or modality.
  const available = (['esc', 'ase'] as const).filter((society) =>
    items.some((item) => allowed(item, { ...state, society })),
  );
  const fallback: SocietyFilter = available.length === 1 ? (available[0] ?? 'all') : 'all';
  if (scopeMatches) {
    notice(
      `This link points to ${fallback === 'all' ? 'content outside your current source filter' : societyLabels[fallback] + ' content'}. Your saved preference is unchanged.`,
    );
    action('Show this section', () => {
      showSocietyTemporarily(fallback);
      schedule(true);
    });
  } else {
    // A population or examination constraint takes priority. The reader must make an explicit,
    // labelled selection. Keep the saved source filter until they separately approve its change.
    const options = validContexts(items, 'all');
    if (options.length === 0) {
      notice(
        'The linked content has no established applicable population and view. No actionable content is displayed.',
      );
    } else {
      const currentAge = options.filter((option) => option.age === state.age);
      const currentView = options.filter((option) => option.view === state.view);
      const preferred = currentAge.length > 0 ? currentAge : currentView.length > 0 ? currentView : options;
      notice(
        'This link points to content outside the selected population or view. Choose the appropriate context explicitly. Source filters may still apply.',
      );
      for (const option of preferred) {
        const label =
          option.view === option.age ? ageLabels[option.age] : `${ageLabels[option.age]} · ${viewLabels[option.view]}`;
        // Additional accessible recovery choices do not masquerade as the section's own switch.
        action(`Use ${label} for this link`, () => {
          selectContext(option.view, option.age);
          schedule(true);
        });
      }
    }
  }
  restoreAction();
  lastTarget?.removeAttribute('data-shared-link-target');
  lastTarget = undefined;
  if (focus) {
    // Preserve the established local age notice and its keyboard switch when it is visible.
    const localAgeNotice = target.closest('[data-age-scope]')?.querySelector<HTMLElement>('[data-age-notice]');
    if (
      !scopeMatches &&
      localAgeNotice !== undefined &&
      localAgeNotice !== null &&
      localAgeNotice.getClientRects().length > 0
    )
      localAgeNotice.scrollIntoView({ block: 'start' });
    else {
      panel?.scrollIntoView({ block: 'start' });
      status?.focus({ preventScroll: true });
    }
  }
}

let scheduled = false;
let needsFocus = false;
function schedule(focus: boolean): void {
  needsFocus ||= focus;
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(() => {
    scheduled = false;
    const move = needsFocus;
    needsFocus = false;
    resolve(move);
  });
}

window.addEventListener('hashchange', () => {
  schedule(true);
});
window.addEventListener('popstate', () => {
  schedule(true);
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) schedule(true);
});
document.addEventListener('valvia:contextchange', () => {
  schedule(false);
});
document.addEventListener('click', (event) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
  if (link !== null && link.hash !== '' && link.hash === location.hash) schedule(true);
});
if (location.hash !== '') schedule(true);
