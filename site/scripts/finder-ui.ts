import { clearFinderVisit, rememberFinderVisit, takeFinderReturn } from './finder-return';
import { withBase } from '../../core/site/base-path';
import { loadFinderIndex } from './finder-index';
import { bindSuggestions } from './suggestion-ui';
import type { ModelSuggestion } from './finder-suggestions';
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
  version: string;
  filters: FinderFilters;
  matches: { id: string; anchors: string[]; requestedSize?: string | undefined; missingSize: boolean }[];
  focus: string;
  scroll: number;
  displayed: number;
}

const historyView = (): SavedView | undefined => {
  const state: unknown = history.state;
  if (typeof state === 'object' && state !== null && 'valviaFinder' in state) {
    const view = state.valviaFinder as SavedView | null;
    if (view && Array.isArray(view.matches)) return view;
  }
  return undefined;
};

for (const root of document.querySelectorAll<HTMLDetailsElement>('[data-finder-root]')) {
  if (root.closest('[data-catalogue-scope=adult]') === null) continue;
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
  for (const control of form.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>(
    'input,select,button',
  ))
    control.disabled = false;
  let models: FinderModel[] | undefined;
  let committed: ModelSuggestion | undefined;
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
    retry.hidden = true;
    results.replaceChildren();
    more.hidden = true;
    status.textContent = 'Loading catalogue…';
    try {
      models ??= await loadFinderIndex();
      if (ticket !== generation) return;
      if (saved !== undefined) {
        position.value = saved.filters.position ?? '';
        manufacturer.value = saved.filters.manufacturer ?? '';
        type.value = saved.filters.type ?? '';
        size.value = saved.filters.size ?? '';
        displayed = saved.displayed;
        const restored: FinderMatch[] = [];
        for (const entry of saved.matches) {
          const model = models.find((m) => m.id === entry.id);
          const rows = model?.rows.filter((row) => entry.anchors.includes(row.anchor));
          if (
            !model ||
            rows?.length !== entry.anchors.length ||
            (entry.requestedSize !== undefined &&
              (!/^\d+$/.test(entry.requestedSize) || rows.some((row) => row.indexedSizeMm !== entry.requestedSize))) ||
            entry.missingSize !== (entry.requestedSize !== undefined && rows.length === 0) ||
            (entry.missingSize && model.rows.some((row) => row.indexedSizeMm === entry.requestedSize))
          )
            break;
          restored.push({
            model,
            rows,
            requestedSize: entry.requestedSize,
            named: true,
            missingSize: entry.missingSize,
            conflict: false,
          });
        }
        if (
          saved.version !== (document.documentElement.dataset.finderIndex ?? '') ||
          restored.length !== saved.matches.length
        ) {
          matches = [];
          status.textContent = 'Previous catalogue results cannot be verified. Start a fresh lookup.';
          history.replaceState(null, '');
          return;
        }
        matches = restored;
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
      matches = committed
        ? matchFinder(
            models.filter((model) => model.id === committed?.model.id),
            committed.resolveQuery,
            filters(),
          )
        : matchFinder(models, input.value, filters());
      show(matches);
    } catch {
      if (ticket !== generation) return;
      status.textContent = 'The catalogue lookup could not load. Retry or browse by position below.';
      retry.hidden = false;
    }
  };

  const schedule = (): void => {
    ++generation;
    history.replaceState(null, '');
    clearFinderVisit();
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

  const host = form.querySelector<HTMLElement>('[data-suggestions]');
  const suggestions = host
    ? bindSuggestions(input, host, filters, (suggestion) => {
        committed = suggestion;
        input.value = suggestion.resolveQuery;
        schedule();
      })
    : undefined;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    schedule();
  });
  input.addEventListener('input', () => {
    committed = undefined;
    schedule();
  });
  for (const select of [position, type, manufacturer, size])
    select.addEventListener('change', () => {
      schedule();
      if (!committed) suggestions?.update();
    });
  input.addEventListener('focus', () => {
    if (models === undefined && root.open) schedule();
  });
  retry.addEventListener('click', schedule);
  more.addEventListener('click', () => {
    displayed += PAGE_SIZE;
    show(matches);
  });
  form.querySelector('[data-finder-clear]')?.addEventListener('click', () => {
    input.value = '';
    committed = undefined;
    suggestions?.close();
    for (const select of [position, type, manufacturer, size]) select.value = '';
    schedule();
    input.focus();
  });
  root.addEventListener('toggle', () => {
    if (root.open && models === undefined && historyView() === undefined) schedule();
  });
  results.addEventListener('click', (event) => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('[data-finder-link]');
    if (!link) return;
    const saved: SavedView = {
      version: document.documentElement.dataset.finderIndex ?? '',
      filters: filters(),
      matches: matches.map(({ model, rows, requestedSize, missingSize }) => ({
        id: model.id,
        anchors: rows.map((row) => row.anchor),
        requestedSize,
        missingSize,
      })),
      focus: link.dataset.finderLink ?? '',
      scroll: window.scrollY,
      displayed,
    };
    history.replaceState({ ...(history.state as object | null), valviaFinder: saved }, '');
    if (
      event instanceof MouseEvent &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.shiftKey &&
      !event.altKey &&
      event.button === 0
    )
      rememberFinderVisit(link.href, saved);
  });
  const restore = (): void => {
    const returned = takeFinderReturn();
    if (returned !== undefined) history.replaceState({ valviaFinder: returned }, '');
    const saved = historyView();
    if (saved !== undefined) {
      root.open = true;
      void render(saved);
    }
  };
  window.addEventListener('pageshow', restore);
  // No network access until finder intent on an ordinary initial page view.
}
