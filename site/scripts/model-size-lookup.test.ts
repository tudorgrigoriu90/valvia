// @vitest-environment jsdom
import { expect, it } from 'vitest';
it('filters exact rows and rejects invalid duplicate or conflicting size requests', async () => {
  document.body.innerHTML =
    '<div data-model-size-lookup data-size-index="19=size-19-a;19=size-19-b;21=size-21"><p data-model-size-status></p><ul data-model-size-rows></ul><button data-model-size-all>All</button></div><section><table class="catalogue-table"><tbody><tr class="catalogue-section"><th>Group</th></tr><tr id="size-19-a"><th>A</th></tr><tr id="size-19-b"><th>B</th></tr></tbody><tbody><tr id="size-21"><td>21</td></tr></tbody></table></section>';
  history.replaceState(null, '', '/?size=19');
  await import('./model-size-lookup');
  const panel = document.querySelector<HTMLElement>('[data-model-size-lookup]');
  if (!panel) throw new Error('fixture');
  expect(panel.hidden).toBe(false);
  expect(panel.textContent).toContain('Exact 19 mm: 2 rows');
  expect(document.querySelector('#size-21')?.hasAttribute('data-size-lookup-hidden')).toBe(true);
  const set = (url: string) => {
    history.replaceState(null, '', url);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };
  set('/?size=21');
  expect(panel.textContent).toContain('Exact 21 mm: 1 row');
  for (const url of ['/?size=19&size=21', '/?size=19#size-21', '/?size=xyz', '/?size=20']) {
    set(url);
    expect(panel.textContent).toContain('No substitute');
    expect([...document.querySelectorAll('tr[id]')].every((row) => row.hasAttribute('data-size-lookup-hidden'))).toBe(
      true,
    );
  }
  const all = panel.querySelector<HTMLButtonElement>('[data-model-size-all]');
  all?.click();
  expect(panel.hidden).toBe(true);
  expect(document.querySelectorAll('[data-size-lookup-hidden]')).toHaveLength(0);
});
