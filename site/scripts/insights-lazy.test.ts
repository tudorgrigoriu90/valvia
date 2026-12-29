// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { CHOICE } from './insights-choice';
import { startInsights } from './insights';

class Channel {
  postMessage = vi.fn();
  close = vi.fn();
}
const revision = 'v1-0123456789abcdef0123';
function mockBrowser() {
  vi.stubGlobal('BroadcastChannel', Channel);
  vi.stubGlobal('navigator', {
    onLine: true,
    locks: {
      request: vi.fn((_key: string, _options: unknown, run: (lock: unknown) => unknown) => Promise.resolve(run({}))),
    },
  });
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible');
}
it('does not count a prior page open if consent changes while the runtime is loading', async () => {
  vi.useFakeTimers();
  mockBrowser();
  const send = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  vi.stubGlobal('fetch', send);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' }] as unknown as PerformanceEntry[]);
  sessionStorage.clear();
  localStorage.clear();
  Object.assign(document.documentElement.dataset, {
    insights: 'https://insights.invalid',
    insightsSite: location.origin,
    insightsRevision: revision,
  });
  const oldChoice = JSON.stringify({ allowed: false, version: revision, expires: Date.now() + 100000 });
  localStorage.setItem(CHOICE, JSON.stringify({ allowed: true, version: revision, expires: Date.now() + 100000 }));
  document.body.innerHTML = `<form data-search><input type="search"/><div data-search-panel><p data-search-status></p></div></form>
 <aside data-ins-invite hidden></aside><aside data-ins-reminder hidden></aside><article data-atlas-code="D01"></article>`;
  try {
    startInsights(oldChoice);
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).not.toHaveBeenCalled();
    document.dispatchEvent(new CustomEvent('valvia:lookup', { detail: { topic: 'lavi', zero: false } }));
    await vi.advanceTimersByTimeAsync(2000);
    expect(send).toHaveBeenCalledOnce();
  } finally {
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});
