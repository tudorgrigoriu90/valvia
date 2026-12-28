import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';
import { inactiveInsightsAssets, precacheUrls, renderServiceWorker, versionOf } from './service-worker';

describe('precacheUrls (TS-05.3.2)', () => {
  it('maps built files to URLs under the base path, directory pages to their folder URL; crawler-only files stay out', () => {
    expect(
      precacheUrls(
        [
          'index.html',
          'a/b/index.html',
          '404.html',
          '_astro/x.css',
          'pagefind/pagefind.js',
          'icon.svg',
          'sw.js',
          'robots.txt',
          'x.map',
          'og-image.png',
          'sitemap.xml',
          'llms.txt',
        ],
        '/valvia/',
      ),
    ).toEqual([
      '/valvia/',
      '/valvia/a/b/',
      '/valvia/404.html',
      '/valvia/_astro/x.css',
      '/valvia/pagefind/pagefind.js',
      '/valvia/icon.svg',
      '/valvia/robots.txt',
    ]);
  });
});

describe('inactive Insights bundle exclusion', () => {
  const dormant = '_astro/Insights.astro_astro_type_script_index_0_lang.abc.js';
  const files = ['index.html', '_astro/main.js', dormant, 'icon.svg'];
  it('prunes only the unreferenced component script; offline assets remain untouched', () => {
    expect(inactiveInsightsAssets(files, () => '')).toEqual([dormant]);
    expect(inactiveInsightsAssets(['index.html', 'icon.svg'], () => '')).toEqual([]);
  });
  it('rejects references from rendered HTML and unexpected bundled transports', () => {
    expect(() => inactiveInsightsAssets(files, (file) => (file === 'index.html' ? dormant : ''))).toThrow(
      'Inactive Insights transport referenced by index.html',
    );
    expect(() => inactiveInsightsAssets(files, (file) => (file === '_astro/main.js' ? '/v1/count' : ''))).toThrow(
      'Inactive Insights transport referenced by _astro/main.js',
    );
  });
});

describe('versionOf', () => {
  it('changes when any file content changes and is stable otherwise', () => {
    const a = versionOf([
      ['a.html', 'x'],
      ['b.js', 'y'],
    ]);
    expect(
      versionOf([
        ['b.js', 'y'],
        ['a.html', 'x'],
      ]),
    ).toBe(a);
    expect(
      versionOf([
        ['a.html', 'x2'],
        ['b.js', 'y'],
      ]),
    ).not.toBe(a);
    expect(a).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('renderServiceWorker', () => {
  it('embeds the version, base and precache list as JSON', () => {
    const sw = renderServiceWorker(['/valvia/', '/valvia/x.css'], 'abc123', '/valvia/');
    expect(sw).toContain('const VERSION = "abc123";');
    expect(sw).toContain('const BASE = "/valvia/";');
    expect(sw).toContain('const PRECACHE = ["/valvia/","/valvia/x.css"];');
    expect(sw).toContain("self.addEventListener('fetch'");
  });
});

it('prepares the fresh snapshot before automatic activation and restricts fallback to the current cache', () => {
  const sw = renderServiceWorker(['/valvia/'], 'clinical-fix', '/valvia/');
  expect(sw).toContain("new Request(url, { cache: 'reload' })");
  expect(sw).toContain('.then(() => self.skipWaiting())');
  expect(sw).toContain('key !== CACHE');
  expect(sw).toContain('client.navigate(client.url)');
  expect(sw).toContain("fetch(request, { cache: 'no-store' })");
  expect(sw).toContain('caches.match(resource, { cacheName: CACHE, ignoreSearch: true })');
});

function worker(existing = false, search = '?offline=1') {
  const listeners = new Map<string, (event: unknown) => void>();
  const writes: string[] = [];
  const removed: string[] = [];
  const scope = 'https://example.test/valvia/';
  const current = 'valvia-offline:/valvia/:abcd12340000';
  const caches = {
    open(key: string) {
      writes.push(key);
      return Promise.resolve({ addAll: () => Promise.resolve() });
    },
    keys: () =>
      Promise.resolve([
        'valvia-analytics',
        'valvia-abcdef000000',
        'valvia-aaaaaa000000',
        'valvia-offline:/another/:abcd12340000',
        current,
        'valvia-offline:/valvia/:abcd12340001',
      ]),
    match: (_request: unknown, options: { cacheName: string }) =>
      Promise.resolve(options.cacheName === 'valvia-abcdef000000' ? true : undefined),
    delete(key: string) {
      removed.push(key);
      return Promise.resolve(true);
    },
  };
  const self = {
    registration: { active: existing ? {} : null },
    location: { search, origin: 'https://example.test' },
    addEventListener: (type: string, handler: (event: unknown) => void) => listeners.set(type, handler),
    clients: { claim: () => Promise.resolve(), matchAll: () => Promise.resolve([]) },
    skipWaiting: () => Promise.resolve(),
  };
  runInNewContext(renderServiceWorker([scope], 'abcd12340000', '/valvia/'), { self, caches, URL, Request });
  const lifecycle = async (type: 'install' | 'activate') => {
    let promise: Promise<unknown> | undefined;
    listeners.get(type)?.({
      waitUntil: (work: Promise<unknown>) => {
        promise = work;
      },
    });
    if (!promise) throw new Error('Missing lifecycle hook');
    await promise;
  };
  function handled(url: string, method: string) {
    let seen = false;
    listeners.get('fetch')?.({
      request: { url, method },
      respondWith: () => {
        seen = true;
      },
    });
    return seen;
  }
  return { lifecycle, handled, writes, removed, current };
}

it('does not silently reinstall via a stale legacy page, but still updates existing offline readers', async () => {
  const retired = worker(false, '');
  await expect(retired.lifecycle('install')).rejects.toThrow('must be requested');
  expect(retired.writes).toEqual([]);
  for (const candidate of [worker(true, ''), worker(false)]) {
    await candidate.lifecycle('install');
    expect(candidate.writes).toEqual([candidate.current]);
    await candidate.lifecycle('activate');
    expect(candidate.removed).toEqual(['valvia-abcdef000000', 'valvia-offline:/valvia/:abcd12340001']);
  }
});
it('does not intercept a collector, requests outside scope, or non-GET traffic', () => {
  const candidate = worker();
  for (const method of ['GET', 'POST', 'OPTIONS'])
    expect(candidate.handled('https://metrics.example.test/v1/count', method)).toBe(false);
  expect(candidate.handled('https://example.test/v1/count', 'GET')).toBe(false);
  expect(candidate.handled('https://example.test/valvia/v1/count', 'POST')).toBe(false);
  expect(candidate.writes).toEqual([]);
});
