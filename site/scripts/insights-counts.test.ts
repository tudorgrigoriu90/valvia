// @vitest-environment jsdom
import { describe, it, beforeEach, afterEach, expect, vi } from 'vitest';
import { makeCounters } from './insights-counts';
const origin = 'https://insights.invalid';
const version = 'v1-0123456789abcdef0123';
const rows: string[] = [];
const send = vi.fn((url: string, options: RequestInit) => {
  expect(url).toBe(origin + '/v1/count');
  if (typeof options.body !== 'string') throw Error('Expected JSON');
  rows.push(options.body);
  return Promise.resolve(new Response(null, { status: 204 }));
});
beforeEach(() => {
  vi.useFakeTimers();
  rows.length = 0;
  send.mockClear();
  vi.stubGlobal('fetch', send);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
describe('memory-only allowlisted counts', () => {
  it('does not count before consent and never retroactively counts a result', () => {
    let allowed = false;
    const c = makeCounters(origin, version, () => allowed);
    c.lookup({ topic: 'lavi', zero: false });
    c.destination('open', 'atlas');
    expect(vi.getTimerCount()).toBe(0);
    allowed = true;
    c.destination('selected', 'reference');
    c.flush();
    expect(send).not.toHaveBeenCalled();
  });
  it('sends bounded independent cells with no raw input, history, credentials or referrer', () => {
    const c = makeCounters(origin, version, () => true);
    for (let i = 0; i < 21; i++) c.lookup({ topic: 'lavi', zero: false });
    c.destination('selected', 'atlas');
    c.destination('selected', 'reference');
    c.lookup({ topic: 'unknown', zero: true });
    c.destination('selected', 'atlas');
    c.destination('open', 'reference');
    c.flush();
    expect(rows.map((item) => JSON.parse(item) as unknown)).toEqual([
      { version, metric: 'search', code: 'lavi', count: 20 },
      { version, metric: 'search', code: 'lavi', count: 1 },
      { version, metric: 'search', code: 'unknown', count: 1 },
      { version, metric: 'selected', code: 'atlas', count: 1 },
      { version, metric: 'zero', code: 'unknown', count: 1 },
      { version, metric: 'open', code: 'reference', count: 1 },
    ]);
    for (const [, init] of send.mock.calls) {
      expect(init).toMatchObject({
        method: 'POST',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' },
      });
    }
    c.clear();
  });
  it('denies arbitrary values even when supplied as scripted events', () => {
    const c = makeCounters(origin, version, () => true);
    c.lookup();
    c.lookup({ topic: 'patient999', zero: true } as never);
    c.lookup({ topic: 'lavi', zero: 'false' } as never);
    c.destination('open', 'https://invalid.invalid' as never);
    c.flush();
    expect(rows).toEqual([]);
  });
  it('drops pending counts, aborts delivery and never retries on withdrawal, expiry or disconnection', async () => {
    let ok = true;
    const c = makeCounters(origin, version, () => ok);
    c.destination('open', 'atlas');
    c.clear();
    c.flush();
    c.lookup({ topic: 'lavi', zero: true });
    ok = false;
    c.flush();
    expect(rows).toEqual([]);
    ok = true;
    c.lookup({ topic: 'lvot-vti', zero: false });
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    c.flush();
    c.lookup({ topic: 'lavi', zero: true });
    vi.restoreAllMocks();
    c.flush();
    expect(rows).toEqual([]);
    c.lookup({ topic: 'lvot-vti', zero: false });
    c.flush();
    const signal = send.mock.calls[0]?.[1].signal;
    expect(signal?.aborted).toBe(false);
    c.clear();
    expect(signal?.aborted).toBe(true);
    send.mockRejectedValueOnce(new Error('offline'));
    c.destination('open', 'reference');
    await vi.advanceTimersByTimeAsync(30000);
    expect(send).toHaveBeenCalledTimes(2);
  });
});
