// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { CHOICE, REMINDER, createVisit, readChoice } from './insights-choice';
import { startInsights } from './insights';

class Channel {
  static active: Channel;
  postMessage = vi.fn();
  close = vi.fn();
  onmessage?: (message: MessageEvent) => void;
  constructor() {
    Channel.active = this;
  }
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

it('coordinates notice claims and suppresses a restored tab', () => {
  mockBrowser();
  sessionStorage.clear();
  const stop = vi.fn();
  const display = vi.fn();
  const visit = createVisit(stop);
  visit.enter();
  visit.claim(() => false, display);
  expect(display).not.toHaveBeenCalled();
  visit.claim(() => true, display);
  expect(display).toHaveBeenCalledOnce();
  Channel.active.onmessage?.(new MessageEvent('message', { data: 'here' }));
  expect(Channel.active.postMessage).toHaveBeenCalledWith('seen');
  Channel.active.onmessage?.(new MessageEvent('message', { data: 'off' }));
  expect(stop).toHaveBeenCalledOnce();
  visit.off();
  expect(Channel.active.postMessage).toHaveBeenCalledWith('off');
  visit.leave();
  visit.enter();
  visit.claim(() => true, display);
  expect(display).toHaveBeenCalledOnce();
  visit.leave();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('attaches once, counts future actions, stops on withdrawal and checks restored pages', async () => {
  vi.useFakeTimers();
  mockBrowser();
  const send = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  vi.stubGlobal('fetch', send);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' }] as unknown as PerformanceEntry[]);
  sessionStorage.clear();
  localStorage.clear();
  startInsights();
  Object.assign(document.documentElement.dataset, {
    insights: 'https://insights.invalid',
    insightsSite: location.origin,
    insightsRevision: revision,
  });
  startInsights();
  document.body.innerHTML = `<form data-search><input type="search"/><div data-search-panel><p data-search-status></p></div></form>
 <aside data-ins-invite hidden><button type="button" data-ins-close></button><button type="button" data-ins-decline></button><button type="button" data-ins-allow></button></aside>
 <aside data-ins-reminder hidden><button data-ins-dismiss></button></aside><p data-ins-status></p><span data-ins-message></span><button data-ins-no></button><button data-ins-yes></button>
 <article data-atlas-code="D01"></article>`;
  const click = (key: string) => document.querySelector<HTMLButtonElement>('[data-ins-' + key + ']')?.click();
  const lookup = () =>
    document.dispatchEvent(new CustomEvent('valvia:lookup', { detail: { topic: 'lavi', zero: false } }));
  startInsights();
  startInsights();
  lookup();
  document.dispatchEvent(new CustomEvent('valvia:invite-search'));
  expect(document.querySelector<HTMLElement>('[data-ins-invite]')?.hidden).toBe(false);
  click('decline');
  expect(readChoice(revision)?.allowed).toBe(false);
  expect(localStorage.getItem(REMINDER)).toBe('once');
  await vi.advanceTimersByTimeAsync(2000);
  expect(send).not.toHaveBeenCalled();
  click('yes');
  expect(localStorage.getItem(REMINDER)).toBeNull();
  expect(readChoice(revision)?.allowed).toBe(true);
  lookup();
  document.dispatchEvent(new CustomEvent('valvia:result', { detail: { destination: 'atlas' } }));
  expect(send).toHaveBeenCalledTimes(2);
  lookup();
  click('no');
  await vi.advanceTimersByTimeAsync(1800);
  expect(send).toHaveBeenCalledTimes(2);
  expect(readChoice(revision)?.allowed).toBe(false);
  expect(localStorage.getItem(REMINDER)).toBeNull();
  click('yes');
  lookup();
  localStorage.removeItem(CHOICE);
  window.dispatchEvent(new StorageEvent('storage', { key: CHOICE }));
  document.dispatchEvent(new Event('visibilitychange'));
  window.dispatchEvent(new PageTransitionEvent('pagehide'));
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
  await vi.advanceTimersByTimeAsync(1800);
  expect(send).toHaveBeenCalledTimes(2);
  expect(document.querySelector('[data-ins-status]')?.textContent).toContain('Statistics are off');
  window.dispatchEvent(new PageTransitionEvent('pagehide'));
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('offers one-tap combined consent while keeping counts-only and refusal independent', () => {
  vi.useFakeTimers();
  mockBrowser();
  const send = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  vi.stubGlobal('fetch', send);
  vi.spyOn(performance, 'getEntriesByType').mockReturnValue([{ type: 'navigate' }] as unknown as PerformanceEntry[]);
  sessionStorage.clear();
  localStorage.clear();
  Object.assign(document.documentElement.dataset, {
    insights: 'https://insights.invalid',
    insightsSite: 'https://fixture.invalid',
    insightsRevision: revision,
    insightsMisses: 'reviewed-v1',
  });
  document.body.innerHTML = `<form data-search><input type="search"/><div data-search-panel><p data-search-status></p></div></form>
 <aside data-ins-invite hidden><button type="button" data-ins-close></button><button type="button" data-ins-decline></button><button type="button" data-ins-allow></button><button type="button" data-ins-share-misses></button></aside>
 <aside data-ins-reminder hidden><button data-ins-dismiss></button></aside><span data-ins-message></span>`;
  try {
    startInsights();
    const click = (key: string) => document.querySelector<HTMLButtonElement>('[data-ins-' + key + ']')?.click();
    expect(readChoice(revision)).toBeNull();
    expect(document.querySelector<HTMLButtonElement>('[data-ins-share-misses]')?.disabled).toBe(false);
    click('share-misses');
    expect(readChoice(revision)).toMatchObject({ allowed: true, misses: true });
    click('allow');
    expect(readChoice(revision)?.allowed).toBe(true);
    expect(readChoice(revision)?.misses).not.toBe(true);
    click('decline');
    expect(readChoice(revision)?.allowed).toBe(false);
    expect(readChoice(revision)?.misses).not.toBe(true);
    expect(send).not.toHaveBeenCalled();
    window.dispatchEvent(new PageTransitionEvent('pagehide'));
  } finally {
    delete document.documentElement.dataset.insightsMisses;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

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
