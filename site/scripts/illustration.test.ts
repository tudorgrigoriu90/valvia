// @vitest-environment jsdom
import { expect, test, vi } from 'vitest';
import { atlasEntry, atlasFigures, atlasIndex } from '../lib/tte-atlas';
import { figureAt, illustrationTitles } from '../atlas/figures.mjs';
import { mountPager, type Pager } from '../atlas/pager.mjs';
import { firstSlide, readSlide, slideUrl } from './illustration';

test('every standard article can address each of its published views and measurements and retain the reference', () => {
  for (const { code } of atlasIndex()) {
    if (atlasEntry(code).template) continue;
    const { entry } = atlasFigures(code, '/');
    const start = firstSlide(entry);
    for (const axis of ['view', 'panel'] as const) {
      const titles = illustrationTitles(entry, axis);
      expect(titles.length, code).toBe(axis === 'view' ? entry.art.length : entry.panels.length);
      let slide = start;
      for (const [i, title] of titles.entries()) {
        expect(title, code).toBeTruthy();
        slide = figureAt(entry, slide, axis, i);
        expect(slide[axis], code).toBe(i);
        const url = slideUrl('/measurement-atlas/?from=source&method=example#top', start, slide);
        expect(readSlide(entry, url.searchParams), code).toEqual(slide);
        expect(url.searchParams.get('from')).toBe('source');
        expect(url.searchParams.get('method')).toBe('example');
        expect(url.hash).toBe('#top');
      }
    }
  }
});

test.each([
  'view=1&panel=2',
  'view=02&panel=2',
  'view=-2&panel=2',
  'view=2&panel=0',
  'view=2&view=1&panel=2',
  'view=2&panel=999',
  'view=99&panel=99',
])('invalid or incompatible pair %s falls back to the original site', (query) => {
  const { entry } = atlasFigures('M07', '/');
  expect(readSlide(entry, new URLSearchParams(query))).toEqual(firstSlide(entry));
});

test('both endpoints reject repeated clicks and keys, including after a change of direction', () => {
  const figure = document.createElement('div');
  const root = document.createElement('div');
  root.append(figure);
  const onSelect = vi.fn((i: number) => {
    pager.set(i);
  });
  const pager: Pager = mountPager(figure, { kind: 'measurement', index: 0, titles: ['One', 'Two', 'Three'], onSelect });
  const [prev, next] = root.querySelectorAll('button');
  if (!prev || !next) throw new Error('Controls missing');
  const key = (button: HTMLButtonElement, k: string) =>
    button.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: k }));
  key(prev, 'ArrowLeft');
  prev.click();
  expect(onSelect).not.toHaveBeenCalled();
  key(prev, 'ArrowRight');
  expect(root.querySelector('[role=status]')?.textContent).toBe('Two2 / 3');
  next.click();
  expect(next.getAttribute('aria-disabled')).toBe('true');
  next.click();
  key(next, 'ArrowRight');
  expect(onSelect.mock.calls).toEqual([[1], [2]]);
  key(next, 'ArrowLeft');
  prev.click();
  prev.click();
  expect(onSelect.mock.calls).toEqual([[1], [2], [1], [0]]);
  expect(prev.getAttribute('aria-disabled')).toBe('true');
  pager.destroy();
  expect(root.firstElementChild).toBe(figure);
  expect(root.querySelector('button')).toBeNull();
});
