// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
import { RECENT_KEY } from './recent';

const required = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('Missing fixture element');
  return value;
};

const entries = Array.from({ length: 5 }, (_, i) => ({ path: `root/leaf-${String(i)}/`, title: `Leaf ${String(i)}` }));
const markup =
  '<section data-recent hidden><ol></ol><button data-recent-more hidden>Show all</button><button data-recent-clear>Clear</button></section>';
beforeEach(() => {
  vi.resetModules();
  vi.restoreAllMocks();
  localStorage.clear();
  document.documentElement.dataset.base = '/valvia/';
  document.body.innerHTML = '';
});
it('records a visit, renders only three first, toggles the remainder and clears history', async () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(entries));
  document.body.innerHTML =
    '<article data-recent-path="root/leaf-4/" data-recent-title="Updated title"></article>' + markup;
  await import('./recent-ui');
  const section = required(document.querySelector<HTMLElement>('[data-recent]'));
  const more = required(section.querySelector<HTMLButtonElement>('[data-recent-more]'));
  const list = [...section.querySelectorAll<HTMLElement>('li')];
  expect(section.hidden).toBe(false);
  expect(list.map((item) => item.hidden)).toEqual([false, false, false, true, true]);
  expect(list[0]?.querySelector('a')?.getAttribute('href')).toBe('/valvia/root/leaf-4/');
  expect(list[0]?.textContent).toBe('Updated title');
  expect(more.hidden).toBe(false);
  expect(more.getAttribute('aria-expanded')).toBe('false');
  more.click();
  expect(list.every((item) => !item.hidden)).toBe(true);
  expect(more.textContent).toBe('Show less');
  expect(more.getAttribute('aria-expanded')).toBe('true');
  more.click();
  expect(list.map((item) => item.hidden)).toEqual([false, false, false, true, true]);
  required(section.querySelector<HTMLButtonElement>('[data-recent-clear]')).click();
  expect(section.hidden).toBe(true);
  expect(section.querySelectorAll('li')).toHaveLength(0);
  expect(localStorage.getItem(RECENT_KEY)).toBeNull();
});
it('does not expose Show all for three or fewer and defaults to the root base', async () => {
  delete document.documentElement.dataset.base;
  localStorage.setItem(RECENT_KEY, JSON.stringify(entries.slice(0, 3)));
  document.body.innerHTML = markup;
  await import('./recent-ui');
  expect(required(document.querySelector<HTMLElement>('[data-recent-more]')).hidden).toBe(true);
  expect(document.querySelector('li a')?.getAttribute('href')).toBe('/root/leaf-0/');
});
it('handles blocked storage and keeps empty history hidden', async () => {
  document.body.innerHTML = '<article data-recent-path="root/a/" data-recent-title="A"></article>' + markup;
  vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
    throw new Error('denied');
  });
  await import('./recent-ui');
  expect(required(document.querySelector<HTMLElement>('[data-recent]')).hidden).toBe(true);
  expect(document.querySelectorAll('[data-recent] li')).toHaveLength(0);
});
it('runs on a page without recent UI, and ignores incomplete visit metadata', async () => {
  document.body.innerHTML = '<article data-recent-path="root/a/"></article>';
  await import('./recent-ui');
  expect(localStorage.getItem(RECENT_KEY)).toBeNull();
});
it('tolerates a component without the optional more and clear controls', async () => {
  localStorage.setItem(RECENT_KEY, JSON.stringify(entries));
  document.body.innerHTML = '<section data-recent hidden><ol></ol></section>';
  await import('./recent-ui');
  expect(document.querySelectorAll('li')).toHaveLength(5);
});
