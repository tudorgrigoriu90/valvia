// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FinderModel } from './finder-model';

const model: FinderModel = {
  id: 'model',
  href: 'models/model/',
  position: 'mitral',
  type: 'mechanical',
  manufacturer: 'Maker',
  displayName: 'Widget',
  aliases: ['Widget'],
  rows: [
    { anchor: '23', displaySize: '23 mm', indexedSizeMm: '23', evidenceRefs: ['Study'] },
    { anchor: 'group', displaySize: 'Grouped', evidenceRefs: ['Study'] },
  ],
};
const models = [
  model,
  ...Array.from({ length: 14 }, (_, i) => ({
    ...model,
    id: `model-${String(i)}`,
    displayName: `Other ${String(i)}`,
    aliases: [`Other ${String(i)}`],
  })),
];
const loader = vi.fn<() => Promise<FinderModel[]>>();
vi.mock('./finder-index', () => ({
  loadFinderIndex: () => loader(),
  isAdultCatalogue: () => document.documentElement.dataset.ageGroup === 'adult',
}));
const select = (name: string, value: string) =>
  `<select data-finder-${name}><option value=""></option><option value="${value}">${value}</option></select>`;
function nodes() {
  document.body.innerHTML = `<details data-finder-root open><form data-finder-form hidden>
  <input data-finder-query>${select('position', 'mitral')}${select('type', 'mechanical')}${select('manufacturer', 'Maker')}${select('size', '25')}
  <p data-finder-status></p><button type="button" data-finder-retry hidden>Retry</button>
  <button type="button" data-finder-more hidden>More</button><button type="button" data-finder-clear>Clear</button><ul data-finder-results></ul>
  </form></details><details data-finder-root><form data-finder-form></form></details>`;
}
const get = (key: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-finder-${key}]`);
  if (!found) throw new Error(`Missing ${key}`);
  return found;
};
const delay = async () => {
  await vi.advanceTimersByTimeAsync(125);
};
const typeQuery = (text: string) => {
  const input = get('query') as HTMLInputElement;
  input.value = text;
  input.dispatchEvent(new Event('input'));
};
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('finder DOM', () => {
  it('handles loading, recovery, conflicts, pagination, exact rows, history and population switch', async () => {
    vi.useFakeTimers();
    vi.resetModules();
    document.documentElement.dataset.base = '/preview/';
    document.documentElement.dataset.ageGroup = 'adult';
    nodes();
    history.replaceState(null, '');
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });
    loader.mockReset();
    loader.mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(models);
    await import('./finder-ui');
    expect(get('form').hidden).toBe(false);
    get('query').dispatchEvent(new Event('focus'));
    typeQuery('Widget 23');
    expect(get('status').textContent).toContain('Looking up');
    await delay();
    expect(get('status').textContent).toContain('could not load');
    expect(get('retry').hidden).toBe(false);
    get('retry').click();
    await delay();
    expect(get('status').textContent).toContain('Showing 1 of 1');
    expect(get('results').querySelector('a[href$="#23"]')?.getAttribute('href')).toBe('/preview/models/model/#23');
    const row = get('results').querySelector<HTMLAnchorElement>('a[href$="#23"]');
    row?.addEventListener('click', (e) => {
      e.preventDefault();
    });
    row?.click();
    expect(JSON.stringify(history.state)).not.toContain('Widget 23');
    expect(JSON.stringify(history.state)).toContain('"anchors":["23"]');
    window.dispatchEvent(new Event('pageshow'));
    await delay();
    expect(get('status').textContent).toContain('Restored catalogue results');
    expect(scrollSpy).toHaveBeenCalled();
    expect(document.activeElement?.getAttribute('data-finder-link')).toBe('model#23');
    const size = get('size') as HTMLSelectElement;
    size.value = '25';
    size.dispatchEvent(new Event('change'));
    await delay();
    expect(get('status').textContent).toContain('disagree');
    expect(get('results').children).toHaveLength(0);
    size.value = '';
    typeQuery('Widget 24');
    await delay();
    expect(get('results').textContent).toContain('No exact 24 mm row');
    expect(get('results').querySelector('a[href$="#group"]')).not.toBeNull();
    get('results')
      .querySelector<HTMLAnchorElement>('a')
      ?.addEventListener('click', (e) => {
        e.preventDefault();
      });
    get('results').querySelector<HTMLAnchorElement>('a')?.click();
    window.dispatchEvent(new Event('pageshow'));
    await delay();
    expect(get('results').textContent).toContain('No exact 24 mm row');
    typeQuery('Widget');
    await delay();
    expect(get('results').querySelector('details summary')?.textContent).toContain('Choose size / setting');
    typeQuery('unmatched');
    await delay();
    expect(get('status').textContent).toContain('No matching');
    get('clear').click();
    await delay();
    expect(get('results').children).toHaveLength(12);
    expect(get('more').hidden).toBe(false);
    get('more').click();
    expect(get('results').children).toHaveLength(15);
    expect(get('more').hidden).toBe(true);
    get('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await delay();
    expect(get('results').children).toHaveLength(12);
    // Stale IDs from another revision do not become equivalent matches.
    history.replaceState(
      {
        valviaFinder: {
          filters: {},
          matches: [{ id: 'gone', anchors: ['23'] }],
          focus: 'gone#23',
          scroll: 0,
          displayed: 12,
        },
      },
      '',
    );
    window.dispatchEvent(new Event('pageshow'));
    await delay();
    expect(get('status').textContent).toContain('fresh lookup');
    document.documentElement.dataset.ageGroup = 'paediatric';
    await delay();
    expect((get('query') as HTMLInputElement).value).toBe('');
    expect(get('results').children).toHaveLength(0);
    expect(get('status').textContent).toBe('');
    get('results').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    window.dispatchEvent(new Event('pageshow'));
    await delay();
    expect(get('results').children).toHaveLength(0);
  });
});
