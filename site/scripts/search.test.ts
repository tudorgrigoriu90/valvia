// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PagefindData, ResultItem } from './search-model';
import type { SearchRequest, SearchResponse } from './search-worker';

const finder = vi.hoisted(() => vi.fn<(query: string) => Promise<ResultItem[]>>());
vi.mock('./finder-search', () => ({ findCatalogueSearchItems: finder }));

class MockWorker extends EventTarget {
  static instances: MockWorker[] = [];
  requests: SearchRequest[] = [];
  terminated = false;
  constructor() {
    super();
    MockWorker.instances.push(this);
  }
  postMessage(message: SearchRequest): void {
    this.requests.push(message);
  }
  terminate(): void {
    this.terminated = true;
  }
  message(response: SearchResponse): void {
    this.dispatchEvent(new MessageEvent('message', { data: response }));
  }
  get ticket(): number {
    return this.requests.at(-1)?.ticket ?? -1;
  }
  page(data: PagefindData[], exhausted = true): void {
    this.message({ kind: 'page', data, exhausted, ticket: this.ticket });
  }
  fail(): void {
    this.message({ kind: 'error', ticket: this.ticket });
  }
}
const worker = (): MockWorker => {
  const active = MockWorker.instances.at(-1);
  if (!active) throw new Error('No worker');
  return active;
};
function q(selector: string): HTMLElement;
function q<T extends HTMLElement>(selector: string, constructor: new () => T): T;
function q(selector: string, constructor?: new () => HTMLElement): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found || (constructor !== undefined && !(found instanceof constructor))) throw new Error(`Missing ${selector}`);
  return found;
}
const topic = (id: string, title = id): PagefindData => ({ url: `/valvia/${id}/`, meta: { title } });
const modelUrl = '/valvia/prosthetic-valve-reference-values/aortic/bioprosthetic/edwards/sapien-3/';
const model: PagefindData = {
  url: modelUrl,
  meta: { title: 'SAPIEN 3', context: 'Aortic', sources: 'ASE 2024', sizes: '26=size-26' },
};
const exact: ResultItem = {
  title: 'SAPIEN 3',
  context: 'Aortic',
  sources: 'ASE 2024',
  size: '26 mm row',
  url: `${modelUrl}#size-26`,
};
const input = () => q('input[type=search]', HTMLInputElement);
const status = () => q('[data-search-status]').textContent;
const list = () => q('[data-search-results]');
const models = () => q('[data-search-model-results]');
const more = () => q('[data-search-more]', HTMLButtonElement);
const retry = () => q('[data-search-retry]', HTMLButtonElement);
const error = () => q('[data-search-error]');
const flush = async (): Promise<void> => {
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
};
async function type(value: string): Promise<void> {
  input().value = value;
  input().dispatchEvent(new Event('input', { bubbles: true }));
  await vi.advanceTimersByTimeAsync(120);
  await flush();
}
function press(target: EventTarget, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('live search DOM U02/U09', () => {
  it('handles generations, error recovery, exact models, pagination, age gates, focus, and modal keyboard controls', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('Worker', MockWorker);
    finder.mockResolvedValue([]);
    document.documentElement.dataset.base = '/valvia/';
    document.documentElement.dataset.ageGroup = 'adult';
    document.body.innerHTML = `
      <form data-search></form>
      <button data-search-open hidden>Search</button>
      <dialog data-search-dialog>
        <button data-search-close>Cancel</button>
        <form data-search hidden><input type="search" /><p data-search-status></p>
          <div data-search-error hidden><button type="button" data-search-retry>Retry</button></div>
          <div data-search-models hidden><ul data-search-model-results></ul></div>
          <div data-search-topics><p data-search-topic-heading hidden></p><ul data-search-results></ul></div>
          <button type="button" data-search-more hidden>Show more</button>
        </form>
      </dialog>
      <textarea></textarea><div id="editable" contenteditable="true"></div>`;
    const dialog = q('dialog', HTMLDialogElement);
    const trigger = q('[data-search-open]', HTMLButtonElement);
    // jsdom's dialog implementation does not model the top layer; emulate the DOM events only.
    Object.defineProperty(dialog, 'showModal', {
      value: vi.fn(() => {
        dialog.open = true;
      }),
    });
    Object.defineProperty(dialog, 'close', {
      value: vi.fn(() => {
        dialog.open = false;
        dialog.dispatchEvent(new Event('close'));
      }),
    });
    Object.defineProperty(q('#editable'), 'isContentEditable', { value: true });
    await import('./search');
    expect(trigger.hidden).toBe(false);
    expect(input().closest('form')?.hidden).toBe(false);
    trigger.click();
    expect(dialog.open).toBe(true);
    expect(document.activeElement).toBe(input());
    expect(press(input(), 'Escape').defaultPrevented).toBe(true);
    expect(dialog.open).toBe(false);
    expect(document.activeElement).toBe(trigger);
    expect(press(document.body, '/', { ctrlKey: true }).defaultPrevented).toBe(false);
    expect(press(document.body, '/', { metaKey: true }).defaultPrevented).toBe(false);
    expect(press(document.body, '/', { altKey: true }).defaultPrevented).toBe(false);
    expect(press(q('textarea'), '/').defaultPrevented).toBe(false);
    expect(press(q('#editable'), '/').defaultPrevented).toBe(false);
    const prevented = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
    prevented.preventDefault();
    document.body.dispatchEvent(prevented);
    expect(dialog.open).toBe(false);
    expect(press(document.body, '/').defaultPrevented).toBe(true);
    expect(dialog.open).toBe(true);
    press(document.body, '/');
    q('[data-search-close]', HTMLButtonElement).click();
    expect(dialog.open).toBe(false);
    trigger.click();
    const submitted = new Event('submit', { bubbles: true, cancelable: true });
    input().closest('form')?.dispatchEvent(submitted);
    expect(submitted.defaultPrevented).toBe(true);

    await type('A');
    const old = worker();
    expect(old.requests[0]).toMatchObject({ kind: 'search', query: 'A', base: '/valvia/' });
    await type('B');
    expect(old.terminated).toBe(true);
    const current = worker();
    old.page([topic('old')]);
    current.message({ kind: 'page', ticket: current.ticket - 1, data: [topic('foreign')], exhausted: true });
    expect(status()).toBe('Searching…');
    current.page([
      topic('fresh', 'B'),
      { ...topic('anchor'), meta: { parameterLinks: JSON.stringify([{ id: 'p-b', label: 'B', terms: ['B'] }]) } },
    ]);
    await flush();
    expect(status()).toBe('2 results');
    expect(list().textContent).toContain('Go to: B');
    expect(list().textContent).not.toContain('foreign');
    const first = q('[data-search-results] a', HTMLAnchorElement);
    first.addEventListener('click', (event) => {
      event.preventDefault();
    });
    first.click();
    input().focus();
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
    expect(document.activeElement).toBe(input());
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    expect(document.activeElement).toBe(first);
    await type('');
    expect(status()).toBe('');
    expect(list().children).toHaveLength(0);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));

    // Broad query includes a duplicate and multiple batches. No false total while candidates remain.
    await type('valve');
    worker().page([model, topic('first'), topic('first')], false);
    await flush();
    expect(worker().requests.at(-1)?.kind).toBe('more');
    worker().page(
      Array.from({ length: 10 }, (_, i) => topic(`n-${String(i)}`)),
      false,
    );
    await flush();
    expect(status()).toBe('Showing 10 results');
    expect(more().hidden).toBe(false);
    expect(q('[data-search-topics]').nextElementSibling).toBe(q('[data-search-models]'));
    more().click();
    expect(status()).toBe('Loading more results…');
    worker().page([topic('last')]);
    await flush();
    expect(status()).toBe('13 results');
    expect(more().hidden).toBe(true);
    expect(document.activeElement?.tagName).toBe('A');
    // Exhausted after a duplicate-only batch: keyboard focus returns to input.
    await type('duplicates');
    worker().page(
      Array.from({ length: 10 }, (_, i) => topic(`d-${String(i)}`)),
      false,
    );
    await flush();
    more().click();
    worker().page([topic('d-0')]);
    await flush();
    expect(document.activeElement).toBe(input());
    expect(status()).toBe('10 results');

    // Failed later batch clears misleading partial data; Retry resets the poisoned worker.
    await type('more failure');
    worker().page(
      Array.from({ length: 10 }, (_, i) => topic(`m-${String(i)}`)),
      false,
    );
    await flush();
    more().click();
    worker().fail();
    await flush();
    expect(error().hidden).toBe(false);
    expect(list().children).toHaveLength(0);
    expect(document.activeElement).toBe(retry());
    expect(status()).toContain('Search unavailable');
    retry().click();
    await flush();
    expect(document.activeElement).toBe(input());
    worker().page([]);
    await flush();
    expect(status()).toBe('No results');

    // The dedicated finder takes priority over an approximation and removes duplicate row results.
    finder.mockResolvedValue([exact, exact]);
    await type('SAPIEN 3 26');
    worker().page([model, topic('related')]);
    await flush();
    expect(models().children).toHaveLength(1);
    expect(models().textContent).toContain('26 mm row');
    expect(models().textContent).toContain('ASE 2024');
    expect(q('[data-search-models]').nextElementSibling).toBe(q('[data-search-topics]'));
    expect(q('[data-search-topic-heading]').hidden).toBe(false);
    finder.mockResolvedValue([]);
    document.documentElement.dataset.ageGroup = 'paediatric';
    await flush();
    expect(models().children).toHaveLength(0);
    worker().page([model]);
    await flush();
    expect(models().textContent).toContain('Adult reference: select Adults');
    expect(models().textContent).not.toContain('26 mm row');

    // An unavailable finder is labelled even when general search succeeds or yields no topics.
    finder.mockRejectedValue(new Error('finder offline'));
    await type('ordinary');
    worker().page([topic('ok')]);
    await flush();
    expect(status()).toContain('1 result. Valve finder unavailable');
    await type('empty');
    worker().page([]);
    await flush();
    expect(status()).toContain('No topics found. Valve finder unavailable');
    finder.mockResolvedValue([exact]);
    await type('device');
    worker().fail();
    await flush();
    expect(status()).toBe('General search unavailable. Showing valve finder matches only.');
    expect(models().children).toHaveLength(1);
    finder.mockResolvedValue([]);
    await type('worker exception');
    worker().dispatchEvent(new Event('error'));
    await flush();
    expect(status()).toContain('Search unavailable');
    await type('timeout');
    await vi.advanceTimersByTimeAsync(30_000);
    await flush();
    expect(status()).toContain('Search unavailable');

    // Stale finder result/rejection cannot overwrite a later generation.
    let rejectOld: ((error: Error) => void) | undefined;
    finder.mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectOld = reject;
        }),
    );
    await type('old finder');
    worker().page([topic('stale')]);
    await type('latest');
    worker().page([topic('new')]);
    await flush();
    rejectOld?.(new Error('late'));
    await flush();
    expect(status()).toBe('1 result');
    expect(list().textContent).toContain('new');
    await type('');
    document.documentElement.dataset.ageGroup = 'adult';
    await flush();
    expect(status()).toBe('');
  });
});
