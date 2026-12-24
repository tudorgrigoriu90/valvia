/**
 * Follow stable public links without silently overriding the user's source or population context.
 * Never remove an age or modality gate. Source overrides apply to this document only.
 */
import { revealLocalTarget } from './local-scope';
import { type SocietyFilter } from './society';
import { restoreSociety, showSocietyTemporarily, societyContext } from './society-filter';
const societyLabels: Record<SocietyFilter, string> = { all: 'All sources', esc: 'ESC/EACVI', ase: 'ASE' };

function candidates(target: HTMLElement): HTMLElement[] {
  // A parameter row can survive its own CSS filters while all its value spans are hidden.
  // Inspect the exact row rather than treating a visible header/empty cell as a matching value.
  const values = target.matches('tr, .threshold-list li')
    ? Array.from(target.querySelectorAll<HTMLElement>('.value'))
    : [];
  return values.length === 0 ? [target] : values;
}

function allowed(candidate: HTMLElement, society: SocietyFilter, checkSociety = true): boolean {
  for (let element: HTMLElement | null = candidate; element !== null; element = element.parentElement) {
    if (
      element.dataset.ageScope === 'unknown' ||
      element.dataset.ageContent === 'unknown' ||
      element.hasAttribute('data-scope-unavailable')
    )
      return false;
    const localAge = element.closest<HTMLElement>('[data-local-age-group]')?.dataset.localAge;
    if (localAge && element.dataset.ageContent && !['both', localAge].includes(element.dataset.ageContent))
      return false;
    if (
      checkSociety &&
      society !== 'all' &&
      element.matches('.value, section[data-societies], li[data-societies], tr[data-societies]')
    ) {
      if (!(element.dataset.societies ?? '').split(' ').includes(society)) return false;
    }
  }
  return true;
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
  const target = id === '' ? null : document.getElementById(id);
  const retired = document.querySelector<HTMLElement>('[data-retired-scope-context]');
  const adultEvidence = retired?.querySelector<HTMLDetailsElement>('[data-retired-adult-evidence]');
  const query = new URL(location.href).searchParams;
  if (
    retired &&
    adultEvidence &&
    (id === retired.closest('section')?.id ||
      target?.closest('[data-retired-scope-context]') ||
      query.get('section') === retired.closest('section')?.id)
  ) {
    const explicitAdult =
      query.getAll('section').length === 1 &&
      query.getAll('age').length === 1 &&
      query.get('section') === retired.closest('section')?.id &&
      query.get('age') === 'adult' &&
      id === adultEvidence.id;
    adultEvidence.open = explicitAdult;
    if (explicitAdult) {
      if (focus) focusDestination(adultEvidence);
      return;
    }
    notice(
      'Paediatric numerical criteria are unavailable for this repair. The prior diagnostic threshold was withdrawn.',
    );
    action('View repair anatomy', () => {
      const url = new URL(location.href);
      url.searchParams.delete('section');
      url.searchParams.delete('age');
      url.hash = retired.closest('section')?.id === 'asa' ? 'pfo-shunt' : 'atrial-switch-baffles';
      history.pushState(history.state, '', url);
      schedule(true);
    });
    action('View adult evidence', () => {
      const url = new URL(location.href);
      url.searchParams.set('section', retired.closest('section')?.id ?? 'systemic-rv');
      url.searchParams.set('age', 'adult');
      url.hash = adultEvidence.id;
      history.pushState(history.state, '', url);
      schedule(true);
    });
    return;
  }

  if (!revealLocalTarget(target)) {
    const childRecovery = document.querySelector<HTMLElement>('[data-paediatric-lv-recovery]:not([hidden])');
    const exactLink = childRecovery?.querySelector<HTMLAnchorElement>('[data-paediatric-lv-link]');
    if (exactLink) {
      notice('Paediatric LVEDD requires a matched measurement method. The adult table remains hidden.');
      const link = document.createElement('a');
      link.href = exactLink.href;
      link.textContent = 'Children · LV dimensions and z-scores';
      buttons?.append(link);
      if (focus) {
        panel?.scrollIntoView({ block: 'start' });
        status?.focus({ preventScroll: true });
      }
      return;
    }

    notice(
      'The requested population or section is unavailable or conflicts with the exact row. No alternative population has been assumed.',
    );
    action('Open available labelled content', () => {
      const url = new URL(location.href);
      url.searchParams.delete('section');
      url.searchParams.delete('age');
      history.pushState(history.state, '', url);
      schedule(true);
    });
    if (focus) {
      panel?.scrollIntoView({ block: 'start' });
      status?.focus({ preventScroll: true });
    }
    return;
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
  const current = societyContext().current;
  const items = candidates(target);
  const scopeMatches = items.some((item) => allowed(item, current, false));
  const matches = items.some((item) => allowed(item, current));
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
  const available = (['esc', 'ase'] as const).filter((society) => items.some((item) => allowed(item, society)));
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
    notice('The exact linked content has no established applicable population. No alternative has been assumed.');
  }
  restoreAction();
  lastTarget?.removeAttribute('data-shared-link-target');
  lastTarget = undefined;
  if (focus) {
    panel?.scrollIntoView({ block: 'start' });
    status?.focus({ preventScroll: true });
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
if (
  location.hash !== '' ||
  new URLSearchParams(location.search).has('section') ||
  new URLSearchParams(location.search).has('age')
)
  schedule(true);
