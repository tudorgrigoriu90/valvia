import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PagefindData } from './search-model';
import type { SearchRequest, SearchResponse } from './search-worker';

const backend = vi.hoisted(() => ({
  search: vi.fn<(query: string) => Promise<{ results: { id: string; data: () => Promise<PagefindData> }[] }>>(),
}));
vi.mock('./__fixtures__/search/pagefind/pagefind.js', () => ({ createInstance: () => backend }));
const base = './__fixtures__/search/';
const result = (id: string) => ({ id, data: () => Promise.resolve({ url: `/valvia/${id}/`, meta: { title: id } }) });
const originalError = console.error;
let scope: {
  fetch: typeof fetch;
  postMessage: (response: SearchResponse) => void;
  onmessage: ((event: { data: SearchRequest }) => void) | null;
};
let messages: SearchResponse[];
const fetchMock = vi.fn<typeof fetch>();

async function load(): Promise<void> {
  vi.resetModules();
  messages = [];
  fetchMock.mockReset();
  scope = {
    fetch: fetchMock,
    postMessage: (response) => {
      messages.push(response);
    },
    onmessage: null,
  };
  vi.stubGlobal('self', scope);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  backend.search.mockReset();
  await import('./search-worker');
}
async function send(request: SearchRequest, expectResponse = true): Promise<void> {
  const count = messages.length;
  scope.onmessage?.({ data: request });
  if (expectResponse)
    await vi.waitFor(() => {
      expect(messages).toHaveLength(count + 1);
    });
  else {
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(messages).toHaveLength(count);
  }
}

afterEach(() => {
  console.error = originalError;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Pagefind worker U02 fail-closed boundary', () => {
  it('initializes lazily, searches full and size stem, deduplicates results and pages them, rejects stale ticket', async () => {
    await load();
    backend.search.mockResolvedValueOnce({ results: Array.from({ length: 11 }, (_, i) => result(String(i))) });
    backend.search.mockResolvedValueOnce({ results: [result('0'), result('11'), result('12'), result('13')] });
    await send({ kind: 'search', query: 'SAPIEN 3 26', ticket: 1, base });
    expect(backend.search.mock.calls).toEqual([['SAPIEN 3 26'], ['SAPIEN 3']]);
    expect(messages[0]).toMatchObject({ kind: 'page', ticket: 1, exhausted: false });
    expect(messages[0]?.kind === 'page' && messages[0].data).toHaveLength(12);
    await send({ kind: 'more', ticket: 999 }, false);
    await send({ kind: 'more', ticket: 1 });
    expect(messages[1]).toMatchObject({
      kind: 'page',
      ticket: 1,
      exhausted: true,
      data: [{ url: '/valvia/12/' }, { url: '/valvia/13/' }],
    });
    backend.search.mockResolvedValueOnce({ results: [] });
    await send({ kind: 'search', query: 'nonsense', ticket: 2, base });
    expect(messages[2]).toEqual({ kind: 'page', ticket: 2, exhausted: true, data: [] });
  });

  it('reports an import failure, not a false empty search', async () => {
    await load();
    await send({ kind: 'search', query: 'TAPSE', ticket: 3, base: './__fixtures__/nonexistent/' });
    expect(messages[0]).toEqual({ kind: 'error', ticket: 3 });
    expect(backend.search).not.toHaveBeenCalled();
  });

  it('catches swallowed non-OK index responses and swallowed decompression errors', async () => {
    await load();
    fetchMock.mockResolvedValueOnce(new Response('unavailable', { status: 503 }));
    backend.search.mockImplementationOnce(async () => {
      await scope.fetch('/valvia/pagefind/index/chunk.pf_index');
      return { results: [] };
    });
    await send({ kind: 'search', query: 'TAPSE', ticket: 4, base });
    expect(messages[0]).toEqual({ kind: 'error', ticket: 4 });
    backend.search.mockImplementationOnce(() => {
      console.error('Pagefind metadata was malformed');
      return Promise.resolve({ results: [] });
    });
    await send({ kind: 'search', query: 'EROA', ticket: 5, base });
    expect(messages[1]).toEqual({ kind: 'error', ticket: 5 });
    // While this check guards Pagefind's tolerated failure, an actually empty query remains distinguishable.
    fetchMock.mockResolvedValueOnce(new Response('ok'));
    backend.search.mockImplementationOnce(async () => {
      await scope.fetch('/valvia/pagefind/index/chunk.pf_index');
      return { results: [] };
    });
    await send({ kind: 'search', query: 'nonsense', ticket: 6, base });
    expect(messages[2]).toEqual({ kind: 'page', ticket: 6, exhausted: true, data: [] });
  });

  it('reports rejected fetches and failed fragments rather than partial pages', async () => {
    await load();
    fetchMock.mockRejectedValueOnce(new Error('offline'));
    backend.search.mockImplementationOnce(async () => {
      await scope.fetch('/valvia/pagefind/index/chunk.pf_index').catch(() => undefined);
      return { results: [] };
    });
    await send({ kind: 'search', query: 'TAPSE', ticket: 7, base });
    expect(messages[0]).toEqual({ kind: 'error', ticket: 7 });
    fetchMock.mockResolvedValueOnce(new Response('missing', { status: 404 }));
    backend.search.mockResolvedValueOnce({
      results: [
        result('ok'),
        {
          id: 'bad',
          data: async () => {
            await scope.fetch('/valvia/pagefind/fragment/bad.pf_fragment');
            return { url: 'bad', meta: {} };
          },
        },
      ],
    });
    await send({ kind: 'search', query: 'EROA', ticket: 8, base });
    expect(messages[1]).toEqual({ kind: 'error', ticket: 8 });
    backend.search.mockResolvedValueOnce({
      results: [{ id: 'bad', data: () => Promise.reject(new Error('fragment')) }],
    });
    await send({ kind: 'search', query: 'AS', ticket: 9, base });
    expect(messages[2]).toEqual({ kind: 'error', ticket: 9 });
  });
});
