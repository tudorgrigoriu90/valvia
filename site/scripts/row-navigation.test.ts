// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it('focuses and highlights exact rows, copies a canonical link, clears obsolete results and returns to history', async () => {
  vi.resetModules();
  document.documentElement.dataset.ageGroup = 'adult';
  document.documentElement.dataset.base = '/valvia/';
  document.body.innerHTML = `<div data-row-utilities hidden><p data-row-description></p><button data-row-copy>Copy</button>
  <a data-row-back href="#fallback">Back</a><p data-row-copy-status></p></div>
  <table class="catalogue-table"><tbody><tr class="catalogue-section"><th>Native</th></tr><tr id="size-23"><th scope="row">23 mm</th><td>Value</td></tr></tbody>
  <tbody><tr id="size-25"><th scope="row">25 mm</th><td>Value</td></tr><tr id="empty"><td>Value</td></tr></tbody></table>`;
  history.replaceState(null, '', '/valvia/model/?ignored=free-text#size-23');
  const first = document.getElementById('size-23') as HTMLTableRowElement;
  const second = document.getElementById('size-25') as HTMLTableRowElement;
  const scroll = vi.fn();
  Object.defineProperty(first, 'scrollIntoView', { value: scroll, configurable: true });
  vi.spyOn(first, 'getClientRects').mockReturnValue({ length: 1 } as DOMRectList);
  const clipboard = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: clipboard }, configurable: true });
  await import('./row-navigation');
  expect(first).toHaveProperty('tabIndex', -1);
  expect(first.hasAttribute('data-row-highlight')).toBe(true);
  expect(scroll).toHaveBeenCalled();
  expect(document.activeElement).toBe(first);
  expect(document.querySelector('[data-row-description]')?.textContent).toContain('23 mm · Native');
  const copy = document.querySelector<HTMLButtonElement>('[data-row-copy]');
  copy?.click();
  await Promise.resolve();
  expect(clipboard).toHaveBeenCalledWith(location.origin + '/valvia/model/#size-23');
  expect(document.querySelector('[data-row-copy-status]')?.textContent).toBe('Row link copied.');
  history.replaceState(null, '', '#size-25');
  window.dispatchEvent(new Event('hashchange'));
  expect(second.hasAttribute('data-row-highlight')).toBe(true);
  expect(first.hasAttribute('data-row-highlight')).toBe(false);
  clipboard.mockRejectedValueOnce(new Error('denied'));
  copy?.click();
  await Promise.resolve();
  expect(document.querySelector('[data-row-copy-status] a')?.getAttribute('href')).toBe(
    location.origin + '/valvia/model/#size-25',
  );
  document.dispatchEvent(new CustomEvent('valvia:row-selection', { detail: 'empty' }));
  expect(document.querySelector('[data-row-description]')?.textContent).toContain('Selected row: .');
  document.dispatchEvent(new CustomEvent('valvia:row-selection', { detail: 1 }));
  document.dispatchEvent(new CustomEvent('valvia:row-selection', { detail: '' }));
  expect(document.querySelector<HTMLElement>('[data-row-utilities]')?.hidden).toBe(true);
  copy?.click();
  expect(clipboard).toHaveBeenCalledTimes(2);
  history.replaceState(null, '', '#%invalid');
  window.dispatchEvent(new Event('popstate'));
  expect(document.querySelector<HTMLElement>('[data-row-utilities]')?.hidden).toBe(true);
  history.replaceState(null, '', '#size-25');
  document.documentElement.dataset.ageGroup = 'paediatric';
  await Promise.resolve();
  expect(second.hasAttribute('data-row-highlight')).toBe(false);
  document.documentElement.dataset.ageGroup = 'adult';
  await Promise.resolve();
  expect(second.hasAttribute('data-row-highlight')).toBe(true);
  const back = document.querySelector<HTMLAnchorElement>('[data-row-back]');
  const backSpy = vi.spyOn(history, 'back').mockImplementation(() => undefined);
  const ref = vi.spyOn(document, 'referrer', 'get').mockReturnValue('');
  back?.dispatchEvent(new MouseEvent('click', { cancelable: true }));
  expect(backSpy).not.toHaveBeenCalled();
  ref.mockReturnValue('https://outside.example/');
  history.pushState(null, '', '#size-25');
  back?.dispatchEvent(new MouseEvent('click', { cancelable: true }));
  expect(backSpy).not.toHaveBeenCalled();
  ref.mockReturnValue(location.origin + '/valvia/');
  expect(back?.dispatchEvent(new MouseEvent('click', { cancelable: true }))).toBe(false);
  expect(backSpy).toHaveBeenCalledOnce();
});
