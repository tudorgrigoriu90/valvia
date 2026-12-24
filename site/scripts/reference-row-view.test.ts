// @vitest-environment jsdom
import { expect, it } from 'vitest';
it('preserves exact row anchors, no substitution, and resets all rows for malformed hashes', async () => {
  document.body.innerHTML =
    '<div data-reference-row-view></div><section id="topic"><div data-reference-row-view><div data-reference-row-controls hidden><select data-reference-row-select><option value="">All</option><option value="row-a">A</option><option value="row-b">B</option></select><button data-reference-row-all>All</button></div><div id="row-a" data-reference-row>A</div><div id="row-b" data-reference-row>B</div></div></section>';
  history.replaceState(null, '', '/#row-a');
  await import('./reference-row-view');
  const select = document.querySelector<HTMLSelectElement>('[data-reference-row-select]');
  if (!select) throw new Error('fixture');
  expect(select.value).toBe('row-a');
  expect(document.querySelector('#row-b')?.hasAttribute('data-reference-row-hidden')).toBe(true);
  select.value = 'row-b';
  select.dispatchEvent(new Event('change'));
  expect(location.hash).toBe('#row-b');
  expect(document.querySelector('#row-a')?.hasAttribute('data-reference-row-hidden')).toBe(true);
  document.querySelector<HTMLButtonElement>('[data-reference-row-all]')?.click();
  expect(location.hash).toBe('#topic');
  expect(document.querySelectorAll('[data-reference-row-hidden]')).toHaveLength(0);
  history.replaceState(null, '', '/#%');
  window.dispatchEvent(new HashChangeEvent('hashchange'));
  expect(select.value).toBe('');
  expect(document.querySelectorAll('[data-reference-row-hidden]')).toHaveLength(0);
});
