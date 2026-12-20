/**
 * Instant search (TS-04.4.2, ADR 0004). Loads the Pagefind index on first use and renders results as you type.
 * Progressive enhancement: without JavaScript the search box is hidden behind a notice.
 */
import { resultCountLabel, toResultItems, withoutSize, type PagefindData, type ResultItem } from './search-model';

interface PagefindResult {
  id: string;
  data: () => Promise<PagefindData>;
}
interface Pagefind {
  search: (query: string) => Promise<{ results: PagefindResult[] }>;
}

/** Results for the query, then for the query without a trailing size (audit 20), without duplicates. */
async function searchWithSize(pf: Pagefind, query: string): Promise<PagefindResult[]> {
  const stripped = withoutSize(query);
  const [full, model] = await Promise.all([
    pf.search(query),
    stripped === undefined ? Promise.resolve({ results: [] }) : pf.search(stripped),
  ]);
  const seen = new Set(full.results.map((r) => r.id));
  return [...full.results, ...model.results.filter((r) => !seen.has(r.id))];
}

const MAX_RESULTS = 10;
let pagefind: Promise<Pagefind> | undefined;

function loadPagefind(): Promise<Pagefind> {
  const base = document.documentElement.dataset.base ?? '/';
  pagefind ??= import(/* @vite-ignore */ `${base}pagefind/pagefind.js`) as Promise<Pagefind>;
  return pagefind;
}

function render(list: HTMLElement, status: HTMLElement, items: ResultItem[]): void {
  list.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = item.url;
      const title = document.createElement('span');
      title.className = 'search-results__title';
      title.textContent = item.title;
      link.append(title);
      if (item.context !== '') {
        const context = document.createElement('span');
        context.className = 'search-results__context';
        context.textContent = item.context;
        link.append(context);
      }
      if (item.size !== '') {
        const size = document.createElement('span');
        size.className = 'search-results__size';
        size.textContent = item.size;
        link.append(size);
      }
      if (item.sources !== '') {
        const sources = document.createElement('span');
        sources.className = 'search-results__sources';
        sources.textContent = item.sources;
        link.append(sources);
      }
      li.append(link);
      return li;
    }),
  );
  status.textContent = resultCountLabel(items.length);
}

for (const form of document.querySelectorAll<HTMLFormElement>('[data-search]')) {
  const input = form.querySelector<HTMLInputElement>('input[type="search"]');
  const list = form.querySelector<HTMLElement>('[data-search-results]');
  const status = form.querySelector<HTMLElement>('[data-search-status]');
  if (input === null || list === null || status === null) continue;
  form.hidden = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
  });
  let latest = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = input.value.trim();
      const ticket = ++latest;
      if (query === '') {
        list.replaceChildren();
        status.textContent = '';
        return;
      }
      void loadPagefind()
        .then((pf) => searchWithSize(pf, query))
        .then((results) => Promise.all(results.slice(0, MAX_RESULTS).map((r) => r.data())))
        .then((data) => {
          if (ticket === latest) render(list, status, toResultItems(data, query));
        });
    }, 120);
  });
}
