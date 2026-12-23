import { claimFinderVisit, returnToFinder } from './finder-return';
import { isAdultCatalogue } from './finder-index';

const utilities = document.querySelector<HTMLElement>('[data-row-utilities]');
const table = document.querySelector<HTMLTableElement>('.catalogue-table');
const description = utilities?.querySelector<HTMLElement>('[data-row-description]');
const copy = utilities?.querySelector<HTMLButtonElement>('[data-row-copy]');
const back = utilities?.querySelector<HTMLAnchorElement>('[data-row-back]');
const status = utilities?.querySelector<HTMLElement>('[data-row-copy-status]');

if (utilities && table && description && copy && back && status) {
  const visit = claimFinderVisit(back.href);
  const focusRow = utilities.querySelector<HTMLButtonElement>('[data-row-focus]');
  if (visit) {
    back.textContent = 'Back to results';
    back.href = visit.from;
  }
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
    utilities.hidden = !isAdultCatalogue() || (selected === undefined && visit === undefined);
    copy.hidden = selected === undefined;
    description.hidden = selected === undefined;
    if (focusRow) focusRow.hidden = selected === undefined || table.closest('[data-selected-row-view]') !== null;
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

  // Ordinary browser Back remains untouched. The named control explicitly returns to the
  // finder and hands off only the verified original public catalogue view, regardless of fragments.
  back.addEventListener('click', () => {
    if (visit && !returnToFinder(visit)) back.textContent = 'Open valve finder';
  });
  focusRow?.addEventListener('click', () => {
    const select = table
      .closest('[data-catalogue-row-view]')
      ?.querySelector<HTMLSelectElement>('[data-row-view-select]');
    if (!selected || !select || !isAdultCatalogue()) return;
    select.value = selected.id;
    select.dispatchEvent(new Event('change'));
    select.focus();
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
