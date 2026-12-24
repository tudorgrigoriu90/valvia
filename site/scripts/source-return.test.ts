// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
it('restores the original source section, age scope and context only on exact build and preference', async () => {
  document.documentElement.dataset.build = 'test';
  history.replaceState(null, '', '/');
  document.body.innerHTML =
    '<section id="section" class="block"><div data-local-age-group data-local-age="adult"><details><a data-source-use-link="source" href="#target">Source</a></details></div></section><a data-source-use-link="orphan" href="#orphan">Orphan</a>';
  const link = document.querySelector<HTMLAnchorElement>('[data-source-use-link="source"]');
  if (!link) throw new Error('fixture');
  const rects = vi.spyOn(link, 'getClientRects').mockReturnValue([{ x: 0, y: 0 }] as unknown as DOMRectList);
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
    fn(1);
    return 1;
  });
  await import('./source-return');
  const click = (item: HTMLAnchorElement, mods: MouseEventInit) => {
    const e = new MouseEvent('click', { bubbles: true, cancelable: true, ...mods });
    item.dispatchEvent(e);
    e.preventDefault();
  };
  for (const mod of [{ button: 1 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }]) {
    history.replaceState(null, '');
    click(link, mod);
    expect(history.state).toBeNull();
  }
  const orphan = document.querySelector<HTMLAnchorElement>('[data-source-use-link="orphan"]');
  if (!orphan) throw new Error('fixture');
  click(orphan, {});
  expect(history.state).toBeNull();
  click(link, {});
  expect(history.state).toMatchObject({
    valviaSourceReturn: { section: 'section', source: 'source', age: 'adult', build: 'test' },
  });
  const pageshow = () => window.dispatchEvent(new Event('pageshow'));
  for (const state of [
    null,
    { unrelated: true },
    { valviaSourceReturn: null },
    { valviaSourceReturn: { build: 'wrong', saved: 'all' } },
    { valviaSourceReturn: { build: 'test', saved: 'ase' } },
    { valviaSourceReturn: { build: 'test', saved: 'all', section: 'no', source: 'source' } },
    { valviaSourceReturn: { build: 'test', saved: 'all', section: 'section', source: 'source', age: 'paediatric' } },
  ]) {
    history.replaceState(state, '');
    pageshow();
    expect(history.state).toEqual(state);
  }
  history.replaceState(
    {
      valviaSourceReturn: {
        build: 'test',
        saved: 'all',
        current: 'esc',
        section: 'section',
        source: 'source',
        age: 'adult',
        scroll: 12,
      },
    },
    '',
  );
  pageshow();
  expect(link.closest('details')?.open).toBe(true);
  expect(document.documentElement.dataset.society).toBe('esc');
  expect(document.activeElement).toBe(link);
  expect(scroll).toHaveBeenCalledWith(0, 12);
  expect(history.state).toEqual({});
  rects.mockReturnValue([] as unknown as DOMRectList);
  history.replaceState(
    {
      valviaSourceReturn: {
        build: 'test',
        saved: 'all',
        current: 'invalid',
        section: 'section',
        source: 'source',
        age: 'adult',
        scroll: 12,
      },
    },
    '',
  );
  pageshow();
  expect(history.state).toEqual({});
  vi.restoreAllMocks();
});
