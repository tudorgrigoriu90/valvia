// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Missing fixture element');
  return value;
}

it('reflects width, end scrolling and filter changes in the actual table attributes', async () => {
  document.body.innerHTML = `
    <div data-table-frame></div><div data-table-frame><div class="table-scroll"></div></div>
    <div data-table-frame><div class="table-scroll"><table></table></div></div>
    <div data-table-frame id="valid"><div class="table-scroll"><table><tbody><tr><td>Value</td></tr></tbody></table></div>
    <p id="hint" data-table-scroll-hint hidden>More columns</p></div>`;
  const frame = required(document.querySelector<HTMLElement>('#valid'));
  const scroller = required(frame.querySelector<HTMLElement>('.table-scroll'));
  const hint = required(frame.querySelector<HTMLElement>('p'));
  let width = 300;
  let scrollWidth = 1000;
  Object.defineProperties(scroller, {
    clientWidth: { get: () => width },
    scrollWidth: { get: () => scrollWidth },
  });
  let refresh = (): void => undefined;
  const observe = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(callback: () => void) {
        refresh = callback;
      }
      observe = observe;
    },
  );
  await import('./table-scroll');
  expect(hint.hidden).toBe(false);
  expect(frame.hasAttribute('data-table-overflow-end')).toBe(true);
  expect(scroller.getAttribute('aria-describedby')).toBe('hint');
  expect(observe).toHaveBeenCalledWith(scroller);
  expect(observe).toHaveBeenCalledWith(scroller.querySelector('table'));
  scroller.scrollLeft = 699;
  scroller.dispatchEvent(new Event('scroll'));
  expect(hint.hidden).toBe(true);
  expect(frame.hasAttribute('data-table-overflow-end')).toBe(false);
  expect(scroller.hasAttribute('aria-describedby')).toBe(false);
  scroller.scrollLeft = 0;
  refresh();
  expect(hint.hidden).toBe(false);
  width = 0;
  refresh();
  expect(hint.hidden).toBe(true);
  width = 300;
  window.dispatchEvent(new Event('resize'));
  expect(hint.hidden).toBe(false);
  scrollWidth = 300;
  document.documentElement.dataset.society = 'ase';
  await Promise.resolve();
  expect(hint.hidden).toBe(true);
  scrollWidth = 500;
  window.dispatchEvent(new Event('pageshow'));
  expect(hint.hidden).toBe(false);
  scrollWidth = 300;
  document.dispatchEvent(new CustomEvent('valvia:row-selection'));
  expect(hint.hidden).toBe(true);
  vi.unstubAllGlobals();
});

it('keeps resize and scroll recovery when ResizeObserver is unavailable', async () => {
  vi.resetModules();
  vi.stubGlobal('ResizeObserver', undefined);
  document.body.innerHTML = `<div data-table-frame><div class="table-scroll"><table></table></div><p data-table-scroll-hint id="hint" hidden></p></div>`;
  const scroller = required(document.querySelector<HTMLElement>('.table-scroll'));
  const hint = required(document.querySelector<HTMLElement>('p'));
  Object.defineProperties(scroller, { clientWidth: { value: 300 }, scrollWidth: { value: 450 } });
  await import('./table-scroll');
  expect(hint.hidden).toBe(false);
  scroller.scrollLeft = 150;
  scroller.dispatchEvent(new Event('scroll'));
  expect(hint.hidden).toBe(true);
  vi.unstubAllGlobals();
});
