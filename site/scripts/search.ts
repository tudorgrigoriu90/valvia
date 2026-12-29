/** Lazy, generation-bound search. Query text is transient: no URL, storage, analytics or logging. */
import {
  isModelResult,
  populationNote,
  rankItems,
  resultCountLabel,
  toResultItems,
  type ResultItem,
} from './search-model';
import type { SearchForm } from './insights-search';
import type { bindSuggestions } from './suggestion-ui';
import { withBase } from '../../core/site/base-path';
import type { SearchRequest, SearchResponse } from './search-worker';

const MAX_RESULTS = 10;
const SEARCH_TIMEOUT = 30_000;

// Keep the full optional runtime off the initial load for fresh readers. A saved
// choice or the settings page needs it immediately; an unconsented lookup does not.
declare const __VALVIA_INSIGHTS_ACTIVE__: boolean;
// The undefined fallback is only for the jsdom unit runner, which has no Astro build definition.
const compiledInsights = typeof __VALVIA_INSIGHTS_ACTIVE__ === 'undefined' || __VALVIA_INSIGHTS_ACTIVE__;
const insightsActive = compiledInsights && document.documentElement.hasAttribute('data-insights');
let insightsLoad: Promise<void> | undefined;
function loadInsights(initialChoice: string | null = null) {
  if (!compiledInsights) return Promise.resolve();
  return (insightsLoad ??= import('./insights')
    .then(({ startInsights }) => {
      startInsights(initialChoice);
    })
    .catch(() => {
      insightsLoad = undefined;
    }));
}
if (insightsActive) {
  if (document.querySelector('[data-ins-status]')) void loadInsights();
  else
    try {
      const saved = localStorage.getItem('valvia.insights.choice');
      if (saved !== null) void loadInsights(saved);
    } catch {
      // Unavailable storage cannot authorize analytics.
    }
}

function renderItem(item: ResultItem): HTMLElement {
  const li = document.createElement('li');
  const link = document.createElement('a');
  link.href = item.url;
  for (const [className, value] of [
    ['title', item.title],
    ['context', item.context],
    ['size', item.size],
    ['sources', item.sources],
  ] as const) {
    if (value === '') continue;
    const span = document.createElement('span');
    span.className = `search-results__${className}`;
    span.textContent = value;
    link.append(span);
  }
  const note = populationNote(item.age);
  if (note) {
    const badge = document.createElement('span');
    badge.className = 'search-results__context';
    badge.textContent = note;
    link.append(badge);
  }
  if (item.algorithm) {
    link.setAttribute('aria-label', item.title + (note ? ' · ' + note : ''));
    link.setAttribute('aria-description', item.context + ' · ' + item.sources);
  }
  li.append(link);
  if (item.section !== undefined) {
    const section = document.createElement('a');
    section.className = 'search-results__section';
    section.href = item.section.url;
    const sectionNote = populationNote(item.section.age);
    section.textContent = `Go to: ${item.section.title}${sectionNote ? ' · ' + sectionNote : ''}`;
    li.append(section);
  }
  for (const variant of item.variants ?? []) {
    const section = document.createElement('a');
    section.className = 'search-results__section';
    section.href = variant.url;
    section.textContent = 'Go to: ' + variant.title + ' · ' + populationNote(variant.age);
    li.append(section);
  }
  return li;
}

/** A generation may interrupt an in-flight call. Terminating it also cancels a stale index load and permits retry. */
class SearchWorker {
  private worker: Worker | undefined;
  private pending: ((error: Error) => void) | undefined;

  cancel(): void {
    if (this.pending !== undefined) this.reset();
  }

  reset(): void {
    this.pending?.(new Error('Search interrupted'));
    this.pending = undefined;
    this.worker?.terminate();
    this.worker = undefined;
  }

  async request(message: SearchRequest): Promise<Extract<SearchResponse, { kind: 'page' }>> {
    this.worker ??= new Worker(new URL('./search-worker.ts', import.meta.url), { type: 'module' });
    const worker = this.worker;
    return new Promise((resolve, reject) => {
      const cleanup = (): void => {
        clearTimeout(timeout);
        worker.removeEventListener('message', onMessage);
        worker.removeEventListener('error', onError);
        this.pending = undefined;
      };
      const fail = (error: Error): void => {
        cleanup();
        reject(error);
      };
      const onMessage = (event: MessageEvent<SearchResponse>): void => {
        if (event.data.ticket !== message.ticket) return;
        cleanup();
        if (event.data.kind === 'error') reject(new Error('Search unavailable'));
        else resolve(event.data);
      };
      const onError = (): void => {
        fail(new Error('Search worker unavailable'));
      };
      const timeout = setTimeout(onError, SEARCH_TIMEOUT);
      this.pending = fail;
      worker.addEventListener('message', onMessage);
      worker.addEventListener('error', onError);
      worker.postMessage(message);
    });
  }
}

for (const form of document.querySelectorAll<SearchForm>('[data-search]')) {
  const input = form.querySelector<HTMLInputElement>('input[type="search"]');
  const list = form.querySelector<HTMLElement>('[data-search-results]');
  const status = form.querySelector<HTMLElement>('[data-search-status]');
  const models = form.querySelector<HTMLElement>('[data-search-models]');
  const modelList = form.querySelector<HTMLElement>('[data-search-model-results]');
  const topicHeading = form.querySelector<HTMLElement>('[data-search-topic-heading]');
  const topics = form.querySelector<HTMLElement>('[data-search-topics]');
  const more = form.querySelector<HTMLButtonElement>('[data-search-more]');
  const errorPanel = form.querySelector<HTMLElement>('[data-search-error]');
  const retry = form.querySelector<HTMLButtonElement>('[data-search-retry]');
  if (
    input === null ||
    list === null ||
    status === null ||
    models === null ||
    modelList === null ||
    topicHeading === null ||
    topics === null ||
    more === null ||
    retry === null ||
    errorPanel === null
  )
    continue;
  const compact = form.hasAttribute('data-search-compact');
  const panel = form.querySelector<HTMLElement>('[data-search-panel]');
  const algorithms = form.querySelector<HTMLElement>('[data-search-algorithms]');
  const algorithmList = algorithms?.querySelector<HTMLElement>('[data-search-algorithm-results]');
  const other = form.querySelector<HTMLElement>('[data-search-other]');
  const otherList = other?.querySelector<HTMLElement>('[data-search-other-results]');
  const modelHeading = models.querySelector<HTMLElement>('[data-search-model-heading]');
  let algorithmFailed = false;
  const worker = new SearchWorker();
  const base = document.documentElement.dataset.base ?? '/';
  const suggestionHost = form.querySelector<HTMLElement>('[data-suggestions]');
  // The prediction index is needed only for a search interaction. Keep the
  // clinical reference entry point below its existing script transfer budget.
  let suggestions: ReturnType<typeof bindSuggestions> | undefined;
  let loadingSuggestions = false;
  let composingSuggestion = false;
  const ensureSuggestions = (): void => {
    if (!suggestionHost || suggestions || loadingSuggestions || composingSuggestion) return;
    loadingSuggestions = true;
    void import('./suggestion-ui')
      .then(({ bindSuggestions: bind }) => {
        loadingSuggestions = false;
        if (composingSuggestion) return;
        suggestions = bind(
          input,
          suggestionHost,
          () => ({}),
          (suggestion) => {
            const url = new URL(withBase(base, suggestion.model.href), location.origin);
            if (suggestion.match.requestedSize !== undefined) {
              url.searchParams.set('size', suggestion.match.requestedSize);
              if (suggestion.match.rows.length === 1) url.hash = suggestion.match.rows[0]?.anchor ?? '';
            }
            location.assign(url.href);
          },
        );
        suggestions.update();
      })
      .catch(() => {
        loadingSuggestions = false; /* General search remains available. */
      });
  };
  input.addEventListener('focus', ensureSuggestions);
  input.addEventListener('input', ensureSuggestions);
  input.addEventListener('compositionstart', () => {
    composingSuggestion = true;
  });
  input.addEventListener('compositionend', () => {
    composingSuggestion = false;
    ensureSuggestions();
  });
  let latest = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let buffer: ResultItem[] = [];
  let shown = 0;
  let exhausted = false;
  let finderItems: ResultItem[] = [];
  let finderFailed = false;
  let seen = new Set<string>();
  let lastLink: HTMLAnchorElement | null = null;
  let focusAfterMore = false;

  // Before the optional runtime loads, remember only whether this exact lookup
  // was submitted and completed. Never retain or replay its words or counters.
  let lazyState = 0; // 0 inactive, 1 pending, 2 submitted, 3 results ready
  const offerLazy = () => {
    const ticket = latest;
    lazyState = 0;
    void loadInsights().then(() => {
      if (ticket === latest) document.dispatchEvent(new Event('valvia:invite-search'));
    });
  };
  form.hidden = false;
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (lazyState === 1) lazyState = 2;
    else if (lazyState === 3) offerLazy();
  });

  const renderPage = (): void => {
    let nextLink: HTMLAnchorElement | null = null;
    for (const item of buffer.splice(0, MAX_RESULTS)) {
      const model = isModelResult(item);
      const element = renderItem(item);
      nextLink ??= element.querySelector('a');
      (item.algorithm ? (algorithmList ?? list) : model ? modelList : list).append(element);
      shown++;
    }
    // General topic queries keep clinical topic results before incidental models. Strong named-device intent reverses it.
    if (finderItems.length > 0 && models.nextElementSibling !== topics) topics.before(models);
    else if (finderItems.length === 0 && topics.nextElementSibling !== models) models.before(topics);
    models.hidden = modelList.childElementCount === 0;
    if (modelHeading)
      modelHeading.textContent = finderItems.length ? 'Prosthetic valve models' : 'Other matches in valve tables';
    if (algorithms) algorithms.hidden = !algorithmList?.childElementCount;
    if (other) other.hidden = !otherList?.childElementCount;
    topicHeading.hidden = models.hidden || list.childElementCount === 0;
    const remaining = !exhausted || buffer.length > 0;
    more.hidden = !remaining;
    more.disabled = false;
    const count = remaining ? `Showing ${String(shown)} results` : resultCountLabel(shown);
    status.textContent = finderFailed
      ? `${shown === 0 ? 'No topics found' : count}. Valve finder unavailable; results may be incomplete.`
      : count;
    if (algorithmFailed) status.textContent += '. Algorithm index unavailable; browse the reference categories.';
    const context = form.getAttribute('data-abbr-' + input.value.trim().toLowerCase());
    if (context) status.textContent += '. ' + context;
    errorPanel.hidden = !finderFailed && !algorithmFailed;
    if (focusAfterMore) (nextLink ?? input).focus();
    focusAfterMore = false;
  };

  const failed = (): void => {
    lazyState = 0;
    form.valviaSearch?.reset();
    worker.reset();
    // Finder results are independent; never imply that they represent the full general index.
    buffer = [];
    list.replaceChildren();
    algorithmList?.replaceChildren();
    otherList?.replaceChildren();
    if (algorithms) algorithms.hidden = true;
    if (other) other.hidden = true;
    modelList.replaceChildren(...finderItems.map(renderItem));
    shown = finderItems.length;
    models.hidden = shown === 0;
    topicHeading.hidden = true;
    more.hidden = true;
    more.disabled = false;
    errorPanel.hidden = false;
    status.textContent =
      shown === 0
        ? 'Search unavailable. Try again or browse by category.'
        : 'General search unavailable. Showing valve finder matches only.';
    if (focusAfterMore) retry.focus();
    focusAfterMore = false;
  };

  const accept = (data: ResultItem[]): void => {
    for (const item of data) {
      // A strong finder match uses the exact labelled row(s), not the Pagefind approximation.
      if (finderItems.length > 0 && isModelResult(item)) continue;
      if (seen.has(item.url)) continue;
      seen.add(item.url);
      buffer.push(isModelResult(item) ? { ...item, age: 'adult' } : item);
    }
  };

  const retrieve = async (ticket: number, query: string, initial: boolean): Promise<void> => {
    try {
      if (initial) {
        // Independent local static finder is available even if Pagefind fails. Both promises settle before rendering.
        const finder = import('./finder-search')
          .then((module) => module.findCatalogueSearchItems(query))
          .then((items) => {
            if (ticket === latest) finderItems = items;
          })
          .catch(() => {
            if (ticket === latest) finderFailed = true;
          });
        const pathway = algorithms
          ? import('./algorithm-search')
              .then((module) => module.findAlgorithms(query))
              .catch(() => {
                if (ticket === latest) algorithmFailed = true;
                return [];
              })
          : Promise.resolve([]);
        const general = await Promise.allSettled([
          worker.request({ kind: 'search', ticket, query, base }),
          finder,
          pathway,
        ] as const);
        if (ticket !== latest) return;
        for (const item of finderItems) {
          if (seen.has(item.url)) continue;
          seen.add(item.url);
          buffer.push(item);
        }
        const pathResults = general[2];
        if (pathResults.status === 'fulfilled') accept(pathResults.value);
        const first = general[0];
        if (first.status === 'rejected') throw new Error('Search unavailable');
        exhausted = first.value.exhausted;
        accept(rankItems(toResultItems(first.value.data, query), query));
      }
      while (buffer.length < MAX_RESULTS && !exhausted) {
        const result = await worker.request({ kind: 'more', ticket });
        if (ticket !== latest) return;
        exhausted = result.exhausted;
        accept(rankItems(toResultItems(result.data, query), query));
      }
      if (ticket === latest) {
        renderPage();
        // Only a successful first page settles an explicit submission. Later pages share it.
        if (initial) {
          if (finderFailed || algorithmFailed || input.value.trim() !== query) {
            lazyState = 0;
            form.valviaSearch?.reset();
          } else {
            form.valviaSearch?.ready(shown === 0);
            if (lazyState === 2) offerLazy();
            else if (lazyState === 1) lazyState = 3;
          }
        }
      }
    } catch {
      if (ticket === latest) failed();
    }
  };

  const begin = (delay: number): void => {
    // Invalidate immediately on input, not after debounce. Even an old successful response cannot repaint.
    const ticket = ++latest;
    clearTimeout(timer);
    worker.cancel();
    list.replaceChildren();
    modelList.replaceChildren();
    algorithmList?.replaceChildren();
    otherList?.replaceChildren();
    if (algorithms) algorithms.hidden = true;
    if (other) other.hidden = true;
    algorithmFailed = false;
    buffer = [];
    seen = new Set();
    shown = 0;
    exhausted = false;
    finderItems = [];
    finderFailed = false;
    lastLink = null;
    focusAfterMore = false;
    models.hidden = true;
    topicHeading.hidden = true;
    more.hidden = true;
    errorPanel.hidden = true;
    const query = input.value.trim();
    lazyState = query && insightsActive && !form.valviaSearch && !composingSuggestion ? 1 : 0;
    if (compact && panel) panel.hidden = query === '';
    status.textContent = query === '' ? '' : 'Searching…';
    if (query === '') {
      form.valviaSearch?.reset();
      return;
    }
    form.valviaSearch?.begin();
    timer = setTimeout(() => void retrieve(ticket, query, true), delay);
  };
  if (compact) {
    const dismiss = (): void => {
      input.value = '';
      suggestions?.close();
      begin(0);
    };
    form.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && panel?.hidden === false) {
        event.preventDefault();
        dismiss();
        input.focus();
      }
    });
    errorPanel.querySelector('a')?.addEventListener('click', (event) => {
      if (document.documentElement.hasAttribute('data-home')) {
        event.preventDefault();
        dismiss();
        document.dispatchEvent(new Event('valvia:home-browse'));
      }
    });
    const dismissOutside = (event: Event): void => {
      if (panel?.hidden === false && event.target instanceof Element && !form.contains(event.target)) dismiss();
    };
    document.addEventListener('click', dismissOutside);
    // A keyboard user tabbing beyond search and population controls must not
    // have the next Home target covered by the non-modal results panel.
    document.addEventListener('focusin', dismissOutside);
  }
  input.addEventListener('input', () => {
    begin(120);
  });
  retry.addEventListener('click', () => {
    input.focus();
    begin(0);
  });
  more.addEventListener('click', () => {
    focusAfterMore = true;
    more.disabled = true;
    status.textContent = 'Loading more results…';
    void retrieve(latest, input.value.trim(), false);
  });
  form.addEventListener('click', (event) => {
    if (event.target instanceof Element) lastLink = event.target.closest('a');
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted && lastLink?.isConnected === true) lastLink.focus();
  });
}

const searchInput = document.querySelector<HTMLInputElement>('[data-search] input[type="search"]');
if (searchInput !== null) {
  document.addEventListener('keydown', (event) => {
    const target = event.target;
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    if (
      target instanceof HTMLElement &&
      (target.isContentEditable || target.closest('input,textarea,select,button') !== null)
    )
      return;
    event.preventDefault();
    searchInput.focus();
  });
}
