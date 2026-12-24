// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
it('restores only the exact build-bound reference, scope, scroll and focus', async () => {
  document.documentElement.dataset.build = 'synthetic-build';
  history.replaceState(null, '', '/?from=exact');
  document.body.innerHTML =
    '<details><summary>Reference</summary><a id="reference" data-measure-reference="exact" href="#anchor">Exact</a></details><a data-return-reference hidden>Return</a><a data-related-reference="exact" href="/topic/#anchor">Related</a>';
  const link = document.querySelector<HTMLAnchorElement>('#reference');
  if (!link) throw new Error('test fixture');
  const rects = vi.spyOn(link, 'getClientRects').mockReturnValue([{ x: 0, y: 0 }] as unknown as DOMRectList);
  const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((fn) => {
    fn(1);
    return 1;
  });
  await import('./measurement-return');
  const back = document.querySelector<HTMLAnchorElement>('[data-return-reference]');
  expect(back?.hidden).toBe(false);
  expect(back?.getAttribute('href')).toContain('/topic/#anchor');
  const click = (options: MouseEventInit) => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...options });
    link.dispatchEvent(event);
    event.preventDefault();
  };
  for (const mod of [{ button: 1 }, { ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { altKey: true }]) {
    history.replaceState(null, '');
    click(mod);
    expect(history.state).toBeNull();
  }
  click({ button: 0 });
  expect(history.state).toMatchObject({ valviaMeasureReturn: { key: 'exact', build: 'synthetic-build' } });
  const pageshow = () => window.dispatchEvent(new Event('pageshow'));
  for (const state of [
    null,
    { unrelated: true },
    { valviaMeasureReturn: null },
    { valviaMeasureReturn: { build: 'wrong', key: 'exact' } },
    { valviaMeasureReturn: { build: 'synthetic-build', key: 'wrong' } },
  ]) {
    history.replaceState(state, '');
    pageshow();
    expect(history.state).toEqual(state);
  }
  history.replaceState(
    { valviaMeasureReturn: { build: 'synthetic-build', key: 'exact', scroll: 42, saved: 'all', current: 'ase' } },
    '',
  );
  pageshow();
  expect(document.documentElement.dataset.society).toBe('ase');
  expect(link.closest('details')?.open).toBe(true);
  expect(document.activeElement).toBe(link);
  expect(scroll).toHaveBeenCalledWith(0, 42);
  expect(history.state).toEqual({});
  rects.mockReturnValue([] as unknown as DOMRectList);
  history.replaceState(
    {
      valviaMeasureReturn: {
        build: 'synthetic-build',
        key: 'exact',
        scroll: NaN,
        saved: 'invalid',
        current: 'invalid',
      },
    },
    '',
  );
  pageshow();
  expect(history.state).toEqual({});
  rects.mockReturnValue([{ x: 0, y: 0 }] as unknown as DOMRectList);
  history.replaceState(
    { valviaMeasureReturn: { build: 'synthetic-build', key: 'exact', scroll: NaN, saved: 'all', current: 'invalid' } },
    '',
  );
  pageshow();
  expect(history.state).toEqual({});
  vi.restoreAllMocks();
});
