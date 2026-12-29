// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { CHOICE, readChoice, storeChoice } from './insights-choice';
import { eligiblePhrase, phraseTransport } from './insights-phrases';
import { mountSearchInsights, type SearchForm } from './insights-search';

const version = 'v1-0123456789abcdef0123';

afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  delete document.documentElement.dataset.insights;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('keeps old and incomplete consent records out of the wording path', () => {
  const now = Date.now();
  expect(storeChoice(version, true, false, now)).toBe(true);
  const expiry = readChoice(version, now)?.expires;
  expect(readChoice(version)?.misses).toBeUndefined();
  expect(storeChoice(version, false, false, now + 100, true)).toBe(true);
  expect(readChoice(version, now + 150)).toEqual({ version, allowed: false, misses: true, expires: expiry });
  expect(readChoice('different')).toBeNull();
  localStorage.setItem(CHOICE, JSON.stringify({ version, allowed: true, expires: expiry, misses: 'true' }));
  expect(readChoice(version)).toBeNull();
});

it('allows unknown terms and drops common identifiers before transmission', async () => {
  for (const q of ['Mustard procedure', 'fjrkdnfjeoelnfflfi', '3D echo-PIV', 'P1/2', 'E/e′']) {
    expect(eligiblePhrase(q)).toBe(true);
  }
  const rejected = [
    'x',
    'Patient 1234',
    'email@example.invalid',
    'RV 800101-9999',
    'a\nb',
    '2026/01/01',
    '<b>MR</b>',
    'A'.repeat(81),
  ];
  const fetcher = vi.fn(() => Promise.resolve(new Response(null, { status: 204 })));
  vi.stubGlobal('fetch', fetcher);
  let on = false;
  const transport = phraseTransport('https://insights.invalid', version, () => on);
  await transport.send('Echo-PIV');
  on = true;
  for (const q of rejected) await transport.send(q);
  expect(fetcher).not.toHaveBeenCalled();
  await transport.send('Echo-PIV');
  expect(fetcher).toHaveBeenCalledWith(
    'https://insights.invalid/v1/miss',
    expect.objectContaining({
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      body: JSON.stringify({ version, query: 'Echo-PIV' }),
    }),
  );
  fetcher.mockRejectedValueOnce(new Error('offline'));
  await transport.send('Echo-PIV');
  transport.clear();
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('requires a current grant, matching input and a committed, completed zero', () => {
  document.documentElement.dataset.insights = 'https://insights.invalid';
  document.body.innerHTML = '<form data-search><input type="search" /></form>';
  const form = document.querySelector<SearchForm>('form');
  const box = form?.querySelector('input');
  if (!form || !box) throw new Error('Search form fixture missing');
  let expiry: number | undefined;
  const send = vi.fn(() => Promise.resolve());
  mountSearchInsights(() => false, { grant: () => expiry, send });
  const hook = form.valviaSearch;
  if (!hook) throw new Error('Missing search hook');
  function submit() {
    form?.dispatchEvent(new Event('submit'));
  }
  box.value = 'Missed term';
  hook.begin();
  submit();
  expiry = 10;
  hook.ready(true);
  hook.begin();
  hook.ready(true);
  box.value = 'new text';
  submit();
  hook.begin();
  submit();
  expiry = 11;
  hook.ready(true);
  hook.begin();
  submit();
  hook.reset();
  hook.ready(true);
  hook.begin();
  hook.ready(false);
  submit();
  expect(send).not.toHaveBeenCalled();
  hook.begin();
  hook.ready(true);
  submit();
  submit();
  expect(send).toHaveBeenCalledExactlyOnceWith('new text');
});
