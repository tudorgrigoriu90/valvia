// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const endpoint = '/valvia/finder-index/fixture.json';
beforeEach(() => {
  vi.resetModules();
  document.documentElement.dataset.finderIndex = endpoint;
  document.documentElement.dataset.ageGroup = 'adult';
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe('versioned catalogue asset', () => {
  it('deduplicates in-flight loads and keeps age scope explicit', async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ models: [] })));
    vi.stubGlobal('fetch', fetcher);
    const { loadFinderIndex, isAdultCatalogue } = await import('./finder-index');
    const first = loadFinderIndex();
    expect(loadFinderIndex()).toBe(first);
    expect(await first).toEqual([]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher.mock.calls[0]?.[0]).toBe(endpoint);
    expect(isAdultCatalogue()).toBe(true);
    document.documentElement.dataset.ageGroup = 'unknown';
    expect(isAdultCatalogue()).toBe(false);
  });
  it('rejects absent URL and bad responses, then allows a retry', async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(new Response('', { status: 503 }))
      .mockResolvedValueOnce(new Response('null'))
      .mockResolvedValueOnce(new Response('123'))
      .mockResolvedValueOnce(new Response('{}'))
      .mockResolvedValueOnce(new Response('{"models":false}'))
      .mockResolvedValueOnce(new Response('{"models":[]}'));
    vi.stubGlobal('fetch', fetcher);
    const { loadFinderIndex } = await import('./finder-index');
    delete document.documentElement.dataset.finderIndex;
    await expect(loadFinderIndex()).rejects.toThrow('unavailable');
    document.documentElement.dataset.finderIndex = endpoint;
    await expect(loadFinderIndex()).rejects.toThrow('unavailable');
    for (let i = 0; i < 4; i++) await expect(loadFinderIndex()).rejects.toThrow('Invalid');
    await expect(loadFinderIndex()).resolves.toEqual([]);
  });
  it('times out a stalled request and does not poison retry', async () => {
    vi.useFakeTimers();
    const fetcher = vi.fn(
      (_: string, options: { signal: AbortSignal }) =>
        new Promise<Response>((_, reject) => {
          options.signal.addEventListener(
            'abort',
            () => {
              reject(new Error('aborted'));
            },
            { once: true },
          );
        }),
    );
    vi.stubGlobal('fetch', fetcher);
    const { loadFinderIndex } = await import('./finder-index');
    const pending = expect(loadFinderIndex()).rejects.toThrow('aborted');
    await vi.advanceTimersByTimeAsync(15000);
    await pending;
    fetcher.mockResolvedValueOnce(new Response('{"models":[]}'));
    await expect(loadFinderIndex()).resolves.toEqual([]);
  });
});
