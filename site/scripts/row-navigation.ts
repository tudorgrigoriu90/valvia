import { isAdultCatalogue } from './finder-index';

const utilities = document.querySelector<HTMLElement>('[data-row-utilities]');
const table = document.querySelector<HTMLTableElement>('.catalogue-table');
const description = utilities?.querySelector<HTMLElement>('[data-row-description]');
const copy = utilities?.querySelector<HTMLButtonElement>('[data-row-copy]');
const back = utilities?.querySelector<HTMLAnchorElement>('[data-row-back]');
const status = utilities?.querySelector<HTMLElement>('[data-row-copy-status]');

if (utilities && table && description && copy && back && status) {
  let selected: HTMLTableRowElement | undefined;
  const rows = [...table.querySelectorAll<HTMLTableRowElement>('tr[id]')];
  const find = (id: string): HTMLTableRowElement | undefined => rows.find((row) => row.id === id);
  const targetHash = (): string => {
    try {
      return decodeURIComponent(location.hash.slice(1));
    } catch {
      return '';
    }
  };

  const update = (id = targetHash(), focus = false): void => {
    selected?.removeAttribute('data-row-highlight');
    selected?.removeAttribute('tabindex');
    selected = isAdultCatalogue() ? find(id) : undefined;
    utilities.hidden = selected === undefined;
    status.replaceChildren();
    if (selected === undefined) return;
    selected.dataset.rowHighlight = '';
    selected.tabIndex = -1;
    const header = selected.querySelector('th[scope="row"]');
    const label = [...(header?.childNodes ?? [])]
      .map((node) => (node.textContent ?? '').trim().replace(/\s+/g, ' '))
      .filter(Boolean)
      .join(' · ');
    const cohort = selected.closest('tbody')?.querySelector('.catalogue-section th')?.textContent.trim() ?? '';
    description.textContent = `Selected row: ${label}${cohort ? ` · ${cohort}` : ''}. Consult the full evidence and notes on this page.`;
    if (focus && selected.getClientRects().length > 0) {
      selected.scrollIntoView({ block: 'center', inline: 'nearest' });
      selected.focus({ preventScroll: true });
    }
  };

  copy.addEventListener('click', () => {
    if (selected === undefined || !isAdultCatalogue()) return;
    const url = new URL(location.pathname, location.origin);
    url.hash = selected.id;
    void (async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'Row link copied.';
      } catch {
        const link = document.createElement('a');
        link.href = url.href;
        link.className = 'row-link-text';
        link.textContent = url.href;
        status.replaceChildren(document.createTextNode('Copy this stable row link: '), link);
      }
    })();
  });

  // When opened by a finder result, the previous page holds its structured view in history.state.
  // Never send the entered query, arbitrary external referrers or clinical answers anywhere.
  back.addEventListener('click', (event) => {
    const referrer = document.referrer;
    if (!referrer || history.length <= 1) return;
    const previous = new URL(referrer);
    const base = document.documentElement.dataset.base ?? '/';
    if (previous.origin === location.origin && previous.pathname.startsWith(base)) {
      event.preventDefault();
      history.back();
    }
  });
  const reroute = (): void => {
    update(targetHash(), true);
  };
  window.addEventListener('hashchange', reroute);
  window.addEventListener('popstate', reroute);
  document.addEventListener('valvia:row-selection', (event) => {
    if (event instanceof CustomEvent && typeof event.detail === 'string') update(event.detail);
  });
  new MutationObserver(() => {
    update();
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-age-group'],
  });
  // The fail-closed population bootstrap has already run before the first clinical HTML.
  update(targetHash(), true);
}
