// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PagefindData } from './search-model';
import type { SearchRequest, SearchResponse } from './search-worker';
import { mountSearchInsights, resetSearchInsights } from './insights-search';

const finder = vi.hoisted(() => vi.fn(() => Promise.resolve([])));
const algorithms = vi.hoisted(() => vi.fn(() => Promise.resolve([])));
vi.mock('./finder-search', () => ({ findCatalogueSearchItems: finder }));
vi.mock('./algorithm-search', () => ({ findAlgorithms: algorithms }));

class Index extends EventTarget {
  static current: Index;
  ticket = 0;
  constructor() {
    super();
    Index.current = this;
  }
  postMessage(message: SearchRequest) {
    this.ticket = message.ticket;
  }
  respond(data: PagefindData[], exhausted = true) {
    this.dispatchEvent(
      new MessageEvent<SearchResponse>('message', {
        data: { kind: 'page', data, exhausted, ticket: this.ticket },
      }),
    );
  }
  terminate() {
    /* Simulate a cancelled worker that may still deliver a response. */
  }
}

let form: HTMLFormElement;
let input: HTMLInputElement;
let events: unknown[];
const atlas = { url: '/valvia/measurement-atlas/analysis/example/?method=test#x', meta: { title: 'Guide' } };
const reference = { url: '/valvia/chamber-size-and-function/left-atrium/#anchor', meta: { title: 'Topic' } };
const click = (index = 0) => {
  const result = form.querySelectorAll<HTMLAnchorElement>('[data-search-results] a').item(index);
  result.addEventListener('click', (event) => {
    event.preventDefault();
  });
  result.click();
};
function submit() {
  form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
}
async function settle() {
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(0);
}
function edit(value: string) {
  input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
}
async function type(value: string) {
  edit(value);
  await vi.advanceTimersByTimeAsync(120);
  await settle();
}
function capture(event: Event) {
  if (event instanceof CustomEvent) events.push([event.type, event.detail]);
}
beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('Worker', Index);
  vi.resetModules();
  document.documentElement.dataset.base = '/valvia/';
  document.documentElement.dataset.insights = '';
  document.body.innerHTML = `
    <form data-search data-search-compact hidden><input type="search"><div data-search-panel hidden>
      <p data-search-status></p><div data-search-error hidden><button type="button" data-search-retry></button></div>
      <div data-search-models hidden><ul data-search-model-results></ul></div>
      <div data-search-algorithms hidden><ul data-search-algorithm-results></ul></div>
      <div data-search-topics><p data-search-topic-heading hidden></p><ul data-search-results></ul></div>
      <button type="button" data-search-more hidden></button>
    </div></form>`;
  const host = document.forms.item(0);
  const field = host?.querySelector('input');
  if (!host || !field) throw new Error('Missing fixture');
  form = host;
  input = field;
  events = [];
  document.addEventListener('valvia:lookup', capture);
  document.addEventListener('valvia:invite-search', capture);
  document.addEventListener('valvia:result', capture);
  await import('./search');
});
afterEach(() => {
  resetSearchInsights();
  document.removeEventListener('valvia:lookup', capture);
  document.removeEventListener('valvia:invite-search', capture);
  document.removeEventListener('valvia:result', capture);
  delete document.documentElement.dataset.insights;
  document.body.replaceChildren();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('global search completion for optional statistics', () => {
  it('leaves operational search alone when Insights is absent', async () => {
    delete document.documentElement.dataset.insights;
    mountSearchInsights();
    await type('lavi');
    submit();
    Index.current.respond([reference]);
    await settle();
    click();
    expect(events).toEqual([]);
  });
  it('ignores typing and repeated submits, and counts only the first selected destination', async () => {
    mountSearchInsights();
    mountSearchInsights();
    await type('LAVI');
    Index.current.respond([atlas, reference]);
    await settle();
    expect(events).toEqual([]);
    submit();
    submit();
    click();
    click(1);
    expect(events).toEqual([
      ['valvia:lookup', { topic: 'lavi', zero: false }],
      ['valvia:result', { destination: 'atlas' }],
    ]);
  });
  it('handles implicit completion by a selected result and excludes unapproved links', async () => {
    mountSearchInsights();
    await type('  LVOT-VTI ');
    Index.current.respond([reference]);
    await settle();
    click();
    click();
    submit();
    await type('not-a-topic');
    Index.current.respond([
      { ...atlas, url: 'https://example.invalid/valvia/measurement-atlas/example/' },
      { ...reference, url: '/valvia/privacy/' },
    ]);
    await settle();
    click();
    click(1);
    expect(events).toEqual([
      ['valvia:lookup', { topic: 'lvot-vti', zero: false }],
      ['valvia:result', { destination: 'reference' }],
    ]);
  });
  it('only emits a zero for a submitted, successful and still current lookup', async () => {
    mountSearchInsights();
    await type('lavi');
    submit();
    const stale = Index.current;
    await type('zz-test-example 37 LAVI');
    stale.respond([]);
    await settle();
    submit();
    submit();
    expect(events).toEqual([]);
    Index.current.respond([]);
    await settle();
    expect(events).toEqual([['valvia:lookup', { topic: 'unknown', zero: true }]]);
    await type('left atrial volume index');
    submit();
    Index.current.respond([]);
    await settle();
    expect(events.at(-1)).toEqual(['valvia:lookup', { topic: 'lavi', zero: true }]);
  });
  it('reduces unconsented completions to a generic invitation trigger without matching topics or destinations', async () => {
    let allowed = false;
    mountSearchInsights(() => allowed);
    await type('lavi');
    Index.current.respond([reference]);
    await settle();
    click();
    await type('LVOT VTI');
    submit();
    Index.current.respond([]);
    await settle();
    expect(events).toEqual([
      ['valvia:invite-search', null],
      ['valvia:invite-search', null],
    ]);
    await type('LAVI');
    submit();
    allowed = true;
    Index.current.respond([atlas]);
    await settle();
    click();
    expect(events).toHaveLength(2);
    await type('LAVI');
    Index.current.respond([atlas]);
    await settle();
    submit();
    allowed = false;
    click();
    expect(events).toHaveLength(3);
    expect(events.at(-1)).toEqual(['valvia:lookup', { topic: 'lavi', zero: false }]);
  });
  it('keeps only the final explicit submit during debounce and supports keyboard-generated activation', async () => {
    mountSearchInsights();
    edit('lav');
    submit();
    await vi.advanceTimersByTimeAsync(60);
    edit('LAVI');
    await vi.advanceTimersByTimeAsync(120);
    await settle();
    Index.current.respond([]);
    await settle();
    expect(events).toHaveLength(0);
    edit('lvot vti');
    submit();
    await vi.advanceTimersByTimeAsync(120);
    await settle();
    Index.current.respond([reference, atlas]);
    await settle();
    const first = form.querySelector<HTMLAnchorElement>('[data-search-results] a');
    if (!first) throw new Error('Missing link');
    first.focus();
    first.addEventListener('click', (event) => {
      event.preventDefault();
    });
    first.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 }));
    click(1);
    expect(events).toEqual([
      ['valvia:lookup', { topic: 'lvot-vti', zero: false }],
      ['valvia:result', { destination: 'reference' }],
    ]);
  });
  it('drops failed, timed-out, incomplete and interrupted generations', async () => {
    mountSearchInsights();
    await type('a');
    submit();
    Index.current.dispatchEvent(new Event('error'));
    await settle();
    await type('b');
    submit();
    await vi.advanceTimersByTimeAsync(30000);
    await settle();
    finder.mockRejectedValueOnce(new Error('unavailable'));
    await type('c');
    submit();
    Index.current.respond([]);
    await settle();
    algorithms.mockRejectedValueOnce(new Error('unavailable'));
    await type('d');
    submit();
    Index.current.respond([reference]);
    await settle();
    click();
    await type('e');
    submit();
    await type('');
    expect(events).toEqual([]);
  });
  it('does not count pagination, incomplete compositions or activity interrupted by a choice change', async () => {
    mountSearchInsights();
    await type('lavi');
    input.dispatchEvent(new Event('compositionstart'));
    submit();
    input.dispatchEvent(new Event('compositionend'));
    Index.current.respond(
      Array.from({ length: 10 }, (_, i) => ({ ...reference, url: reference.url + String(i) })),
      false,
    );
    await settle();
    form.querySelector<HTMLButtonElement>('[data-search-more]')?.click();
    Index.current.respond([atlas]);
    await settle();
    expect(events).toEqual([]);
    submit();
    resetSearchInsights();
    click();
    await type('lvot vti');
    submit();
    resetSearchInsights();
    Index.current.respond([atlas]);
    await settle();
    click();
    expect(events).toEqual([['valvia:lookup', { topic: 'lavi', zero: false }]]);
  });
});
