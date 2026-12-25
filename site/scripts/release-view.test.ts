// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
function el(s: string) {
  const e = document.querySelector<HTMLElement>(s);
  if (!e) throw new Error('Missing fixture ' + s);
  return e;
}
beforeEach(() => {
  vi.resetModules();
  document.documentElement.dataset.base = '/valvia/';
  history.replaceState(null, '', '/');
  document.body.innerHTML = `<section data-release-view data-default-frame="01A"><button data-release-frame="01A" data-box="-10 5 100 80" data-asset="/a.svg" data-alt="A">A</button><button data-release-frame="01B" data-box="0 0 80 100" data-asset="/b.svg" data-alt="B">B</button><button data-release-mode="clean">Clean</button><button data-release-mode="teaching">Teaching</button><button data-release-mode="measurement">Measure</button><p data-release-status></p><svg data-release-canvas><image data-release-image/><g class="callout-frame callout-hidden" data-release-label-frame="01A"><g data-release-label="lv"/></g><g class="callout-frame callout-hidden" data-release-label-frame="01B"><g data-release-label="rv"/></g></svg><section data-release-panel="teaching" hidden><p data-release-label-empty></p><p data-release-structure-status></p><button data-release-clear>Clear</button><div data-release-legend="01A"><button data-release-select="lv">LV</button></div><div data-release-legend="01B"><button data-release-select="rv">RV</button></div></section><section data-release-panel="measurement"><p data-release-method-empty></p><section data-release-method-frame="01B">Exact overlay</section></section><button data-release-zoom="in">+</button><button data-release-zoom="reset">Fit</button><select data-release-compare-frame><option value="">Choose</option><option value="02A" data-asset="/other.svg" data-alt="Other" data-view="02">Other</option></select><img data-release-compare-current/><img data-release-compare-other hidden/><a data-release-compare-link hidden></a></section>`;
});
it('defaults clean, isolates exact teaching marks, clears a missing structure and preserves exact comparison', async () => {
  await import('./release-view');
  expect(el('[data-release-label-frame="01A"]').classList.contains('callout-hidden')).toBe(true);
  expect(el('[data-release-canvas]').getAttribute('viewBox')).toBe('-10 5 100 80');
  el('[data-release-mode="teaching"]').click();
  el('[data-release-select="lv"]').click();
  expect(el('[data-release-label="lv"]').classList.contains('callout-selected')).toBe(true);
  expect(location.search).toContain('structure=lv');
  el('[data-release-frame="01B"]').click();
  expect(el('[data-release-label-frame="01A"]').classList.contains('callout-hidden')).toBe(true);
  expect(el('[data-release-label-frame="01B"]').classList.contains('callout-hidden')).toBe(false);
  expect(location.search).not.toContain('structure=');
  expect(el('[data-release-structure-status]').textContent).toContain('No highlight inferred');
  el('[data-release-mode="measurement"]').click();
  expect(el('[data-release-method-frame]').hidden).toBe(false);
  expect(el('[data-release-label-frame="01B"]').classList.contains('callout-hidden')).toBe(true);
  const comparison = el('[data-release-compare-frame]') as HTMLSelectElement;
  comparison.value = '02A';
  comparison.dispatchEvent(new Event('change'));
  expect(el('[data-release-compare-current]').getAttribute('src')).toBe('/b.svg');
  expect(el('[data-release-compare-other]').getAttribute('src')).toBe('/other.svg');
  expect((el('[data-release-compare-link]') as HTMLAnchorElement).href).toContain(
    '/valvia/echo-by-view/tte/02/?frame=02A',
  );
  el('[data-release-zoom="in"]').click();
  expect(el('[data-release-canvas]').style.width).toBe('125%');
  el('[data-release-zoom="reset"]').click();
  history.replaceState(null, '', '/?frame=01A&frame=01B&mode=measurement');
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(el('[data-release-canvas]').hasAttribute('hidden')).toBe(true);
  expect(el('[data-release-method-frame]').hidden).toBe(true);
});
it('accepts only the exact deep-linked candidate label; measurement mode hides it', async () => {
  history.replaceState(null, '', '/?frame=01B&mode=teaching&structure=rv');
  await import('./release-view');
  expect(el('[data-release-label="rv"]').classList.contains('callout-selected')).toBe(true);
  expect(el('[data-release-label-frame="01A"]').classList.contains('callout-hidden')).toBe(true);
  el('[data-release-mode="measurement"]').click();
  expect(el('[data-release-label-frame="01B"]').classList.contains('callout-hidden')).toBe(true);
});
it('returns only to a staged exact origin, never an externally supplied or duplicate origin', async () => {
  document.body.innerHTML =
    '<a data-release-return-view data-release-origin-frames="01A,01B" hidden>Back</a><a data-release-origin="01A" href="/valvia/echo-by-view/tte/01/?frame=01A&amp;mode=measurement">A</a>';
  history.replaceState(null, '', '/?fromview=01A');
  await import('./release-method-return');
  expect(el('[data-release-return-view]').hidden).toBe(false);
  expect((el('[data-release-return-view]') as HTMLAnchorElement).href).toContain('frame=01A&mode=measurement');
  vi.resetModules();
  el('[data-release-return-view]').hidden = true;
  history.replaceState(null, '', '/?fromview=01A&fromview=01B');
  await import('./release-method-return');
  expect(el('[data-release-return-view]').hidden).toBe(true);
});
