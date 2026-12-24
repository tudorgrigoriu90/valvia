// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import type { FinderModel } from './finder-model';
const mock = vi.hoisted(() => vi.fn<() => Promise<FinderModel[]>>());
vi.mock('./finder-index', () => ({ loadFinderIndex: mock }));
const models: FinderModel[] = [
  {
    id: 'one',
    href: 'models/one/',
    position: 'aortic',
    type: 'mechanical',
    manufacturer: 'Maker',
    displayName: 'Widget',
    aliases: ['Widget', 'WIDG-123'],
    rows: [{ anchor: 'size-23', displaySize: '23 mm', indexedSizeMm: '23', evidenceRefs: [] }],
  },
];
it('only commits explicit active options, handles composition, stale loads and escape', async () => {
  document.body.innerHTML =
    '<input id="query" type="search"><div id="host" hidden><ul id="suggestions" role="listbox" data-suggestion-list></ul><span data-suggestion-status></span></div>';
  const input = document.querySelector<HTMLInputElement>('#query'),
    host = document.querySelector<HTMLElement>('#host');
  if (!input || !host) throw new Error('fixture absent');
  const { bindSuggestions } = await import('./suggestion-ui');
  const commit = vi.fn();
  mock.mockResolvedValue(models);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { value: vi.fn(), configurable: true });
  const binding = bindSuggestions(input, host, () => ({}), commit);
  const type = (text: string) => {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  };
  const key = (value: string) =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key: value, cancelable: true, bubbles: true }));
  const flush = async () => {
    await Promise.resolve();
    await Promise.resolve();
  };
  type('w');
  await flush();
  expect(host.hidden).toBe(true);
  type('wid');
  await flush();
  expect(host.hidden).toBe(false);
  expect(host.querySelector('mark')?.textContent.toLowerCase()).toBe('wid');
  key('Enter');
  expect(commit).not.toHaveBeenCalled();
  key('ArrowDown');
  expect(input.getAttribute('aria-activedescendant')).toBe('suggestions-option-one');
  key('Enter');
  expect(commit).toHaveBeenCalledOnce();
  expect(host.hidden).toBe(true);
  input.dispatchEvent(new Event('compositionstart'));
  type('widget');
  await flush();
  expect(host.hidden).toBe(true);
  input.dispatchEvent(new Event('compositionend'));
  await flush();
  expect(host.hidden).toBe(false);
  key('Escape');
  expect(host.hidden).toBe(true);
  let resolve: ((v: FinderModel[]) => void) | undefined;
  mock.mockImplementationOnce(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  type('wid');
  type('');
  resolve?.(models);
  await flush();
  expect(host.hidden).toBe(true);
  mock.mockRejectedValueOnce(new Error('offline'));
  type('wid');
  await flush();
  expect(host.hidden).toBe(true);
  binding.update();
  await flush();
  expect(host.hidden).toBe(false);
  host.querySelector<HTMLElement>('[role=option]')?.click();
  expect(commit).toHaveBeenCalledTimes(2);
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
});
