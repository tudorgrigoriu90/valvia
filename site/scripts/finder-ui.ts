import { withBase } from '../../core/site/base-path';
import { isAdultCatalogue, loadFinderIndex } from './finder-index';
import {
  matchFinder,
  finderRowLabel,
  finderContext,
  type FinderFilters,
  type FinderMatch,
  type FinderModel,
} from './finder-model';

const BASE = document.documentElement.dataset.base ?? '/';
const PAGE_SIZE = 12;

/** History carries catalogue IDs/row anchors and structured filters, never the entered query. */
interface SavedView {
  filters: FinderFilters;
  matches: { id: string; anchors: string[] }[];
  focus: string;
  scroll: number;
  displayed: number;
}

const historyView = (): SavedView | undefined => {
  const state: unknown = history.state;
  if (typeof state === 'object' && state !== null && 'valviaFinder' in state) {
    const view = state.valviaFinder as SavedView;
    if (Array.isArray(view.matches)) return view;
  }
  return undefined;
};

for (const root of document.querySelectorAll<HTMLDetailsElement>('[data-finder-root]')) {
  const form = root.querySelector<HTMLFormElement>('[data-finder-form]');
  const input = form?.querySelector<HTMLInputElement>('[data-finder-query]');
  const position = form?.querySelector<HTMLSelectElement>('[data-finder-position]');
  const type = form?.querySelector<HTMLSelectElement>('[data-finder-type]');
  const manufacturer = form?.querySelector<HTMLSelectElement>('[data-finder-manufacturer]');
  const size = form?.querySelector<HTMLSelectElement>('[data-finder-size]');
  const status = form?.querySelector<HTMLElement>('[data-finder-status]');
  const results = form?.querySelector<HTMLElement>('[data-finder-results]');
  const retry = form?.querySelector<HTMLButtonElement>('[data-finder-retry]');
  const more = form?.querySelector<HTMLButtonElement>('[data-finder-more]');
  if (!form || !input || !position || !type || !manufacturer || !size || !status || !results || !retry || !more)
    continue;

  form.hidden = false;
  let models: FinderModel[] | undefined;
  let matches: FinderMatch[] = [];
  let generation = 0;
  let displayed = PAGE_SIZE;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const filters = (): FinderFilters => ({
    position: position.value,
    type: type.value,
    manufacturer: manufacturer.value,
    size: size.value,
  });

  const show = (view: FinderMatch[], restore = false): void => {
    if (!isAdultCatalogue()) return;
    if (view.some((match) => match.conflict)) {
      status.textContent = 'Typed size and selected size disagree. Clear one before choosing a row.';
      results.replaceChildren();
      more.hidden = true;
      return;
    }
    const items = view.slice(0, displayed);
    status.textContent =
      view.length === 0
        ? 'No matching models. Change or clear filters; no equivalent valve is implied.'
        : `${restore ? 'Restored catalogue results. ' : ''}Showing ${String(items.length)} of ${String(view.length)} ${view.length === 1 ? 'model' : 'models'}.`;
    results.replaceChildren(
      ...items.map((match) => {
        const { model, rows, requestedSize, missingSize } = match;
        const item = document.createElement('li');
        const context = document.createElement('span');
        context.className = 'finder-context';
        context.textContent = finderContext(model);
        const modelLink = document.createElement('a');
        const url = withBase(BASE, model.href);
        modelLink.href = url;
        modelLink.textContent = model.displayName + ' — full table';
        modelLink.dataset.finderLink = model.id;
        item.append(context, modelLink);
        if (missingSize) {
          const note = document.createElement('p');
          note.textContent = `No exact ${requestedSize ?? ''} mm row. Other labels are not substitutions.`;
          item.append(note);
        }
        const relevant = missingSize ? model.rows.filter((row) => row.indexedSizeMm === undefined) : rows;
        if (relevant.length > 0) {
          const list = document.createElement('ul');
          list.className = 'finder-row-links';
          for (const row of relevant) {
            const li = document.createElement('li');
            const a = document.createElement('a');
            a.href = `${url}#${row.anchor}`;
            a.dataset.finderLink = `${model.id}#${row.anchor}`;
            a.textContent = finderRowLabel(row);
            const evidence = document.createElement('span');
            evidence.className = 'finder-context';
            evidence.textContent = row.evidenceRefs.join('; ');
            li.append(a, evidence);
            list.append(li);
          }
          if (requestedSize !== undefined || restore || relevant.length < model.rows.length) {
            item.append(list);
          } else {
            const details = document.createElement('details');
            const summary = document.createElement('summary');
            summary.textContent = `Choose size / setting (${String(relevant.length)})`;
            details.append(summary, list);
            item.append(details);
          }
        }
        return item;
      }),
    );
    more.hidden = displayed >= view.length;
  };

  const render = async (saved?: SavedView): Promise<void> => {
    const ticket = ++generation;
    if (!isAdultCatalogue()) return;
    retry.hidden = true;
    results.replaceChildren();
    more.hidden = true;
    status.textContent = 'Loading catalogue…';
    try {
      models ??= await loadFinderIndex();
      if (ticket !== generation || !isAdultCatalogue()) return;
      if (saved !== undefined) {
        position.value = saved.filters.position ?? '';
        manufacturer.value = saved.filters.manufacturer ?? '';
        type.value = saved.filters.type ?? '';
        size.value = saved.filters.size ?? '';
        displayed = saved.displayed;
        matches = saved.matches.flatMap((entry) => {
          const model = models?.find((m) => m.id === entry.id);
          return model === undefined
            ? []
            : [
                {
                  model,
                  rows: model.rows.filter((row) => entry.anchors.includes(row.anchor)),
                  named: true,
                  missingSize: false,
                  conflict: false,
                },
              ];
        });
        show(matches, true);
        const focus = [...results.querySelectorAll<HTMLAnchorElement>('[data-finder-link]')].find(
          (a) => a.dataset.finderLink === saved.focus,
        );
        requestAnimationFrame(() => {
          window.scrollTo(0, saved.scroll);
          focus?.focus({ preventScroll: true });
        });
        return;
      }
      matches = matchFinder(models, input.value, filters());
      show(matches);
    } catch {
      if (ticket !== generation || !isAdultCatalogue()) return;
      status.textContent = 'The catalogue lookup could not load. Retry or browse by position below.';
      retry.hidden = false;
    }
  };

  const schedule = (): void => {
    ++generation;
    clearTimeout(timer);
    displayed = PAGE_SIZE;
    matches = [];
    results.replaceChildren();
    more.hidden = true;
    retry.hidden = true;
    status.textContent = 'Looking up catalogue…';
    timer = setTimeout(() => {
      void render();
    }, 120);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    schedule();
  });
  input.addEventListener('input', schedule);
  for (const select of [position, type, manufacturer, size]) select.addEventListener('change', schedule);
  input.addEventListener('focus', () => {
    if (models === undefined && root.open && isAdultCatalogue()) schedule();
  });
  retry.addEventListener('click', schedule);
  more.addEventListener('click', () => {
    displayed += PAGE_SIZE;
    show(matches);
  });
  form.querySelector('[data-finder-clear]')?.addEventListener('click', () => {
    input.value = '';
    for (const select of [position, type, manufacturer, size]) select.value = '';
    schedule();
    input.focus();
  });
  root.addEventListener('toggle', () => {
    if (root.open && isAdultCatalogue() && models === undefined) schedule();
  });
  results.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('[data-finder-link]');
    if (!link || !isAdultCatalogue()) return;
    const saved: SavedView = {
      filters: filters(),
      matches: matches.map(({ model, rows }) => ({ id: model.id, anchors: rows.map((row) => row.anchor) })),
      focus: link.dataset.finderLink ?? '',
      scroll: window.scrollY,
      displayed,
    };
    history.replaceState({ ...(history.state as object | null), valviaFinder: saved }, '');
  });
  // An age switch cancels in-flight results and clears the text and prior clinical-context lookup.
  new MutationObserver(() => {
    if (!isAdultCatalogue()) {
      ++generation;
      clearTimeout(timer);
      input.value = '';
      results.replaceChildren();
      matches = [];
      status.textContent = '';
      more.hidden = true;
      retry.hidden = true;
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-age-group'] });
  const restore = (): void => {
    const saved = historyView();
    if (saved !== undefined && isAdultCatalogue()) {
      root.open = true;
      void render(saved);
    }
  };
  window.addEventListener('pageshow', restore);
  // No network access until finder intent on an ordinary initial page view.
}
