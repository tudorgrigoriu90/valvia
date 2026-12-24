// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { initComparison, initStructureSearch } from './view-comparison';
const q = (s: string) => {
  const e = document.querySelector<HTMLElement>(s);
  if (!e) throw new Error(s);
  return e;
};
it('keeps exact independently selected frames; downloads only when comparison is open', () => {
  document.body.innerHTML =
    '<section data-viewer><button data-frame="01A" data-asset="/a.svg" data-alt="A" aria-pressed="true"></button><button data-frame="01B" data-asset="/b.svg" data-alt="B"></button><details data-view-comparison><select data-compare-frame><option value="">Choose</option><option value="23B" data-view="23" data-asset="/c.svg" data-alt="C">C</option></select><img data-compare-current><img data-compare-other><p data-compare-current-caption></p><p data-compare-other-caption></p><a data-compare-other-link></a><p data-compare-status></p></details></section>';
  const viewer = q('[data-viewer]');
  initComparison(viewer);
  expect(q('[data-compare-current]').hasAttribute('src')).toBe(false);
  (q('[data-view-comparison]') as HTMLDetailsElement).open = true;
  (q('[data-compare-frame]') as HTMLSelectElement).value = '23B';
  q('[data-compare-frame]').dispatchEvent(new Event('change'));
  expect(q('[data-compare-other]').getAttribute('src')).toBe('/c.svg');
  expect(q('[data-compare-current]').getAttribute('src')).toBe('/a.svg');
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01B' } }));
  expect(q('[data-compare-current]').getAttribute('src')).toBe('/b.svg');
  expect(q('[data-compare-other]').getAttribute('src')).toBe('/c.svg');
  expect(q('[data-compare-other-link]').getAttribute('href')).toContain('23/?frame=23B');
});
it('searches only reviewed structures and synonyms', () => {
  document.body.innerHTML =
    '<div data-private-echo-view><input data-structure-search><p data-structure-search-count></p><div data-structure-entry data-terms="Synthetic one alias"></div><div data-structure-entry data-terms="Synthetic two"></div></div>';
  initStructureSearch(q('[data-private-echo-view]'));
  (q('[data-structure-search]') as HTMLInputElement).value = 'alias';
  q('[data-structure-search]').dispatchEvent(new Event('input'));
  expect(q('[data-terms="Synthetic one alias"]').hidden).toBe(false);
  expect(q('[data-terms="Synthetic two"]').hidden).toBe(true);
});
