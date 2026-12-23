// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const required = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('Missing fixture element');
  return value;
};

it('filters aliases and Unicode primes, remaps alphabet links and reveals hidden hash targets', async () => {
  document.body.innerHTML = `
    <div data-glossary-tools hidden><input type="search" data-glossary-filter><p data-glossary-count></p>
      <a data-glossary-letter="E" href="#g-ea">E</a><a data-glossary-letter="G" href="#g-gls">G</a>
      <a data-glossary-letter="Δ" href="#g-deroa">Δ</a>
    </div>
    <dl><div class="glossary__entry" id="g-ea" data-glossary-group="E" data-glossary-search="E/A ratio"></div>
      <div class="glossary__entry" id="g-ee" data-glossary-group="E" data-glossary-search="E/e′ early filling"></div>
      <div class="glossary__entry" id="g-gls" data-glossary-group="G" data-glossary-search="GLS Global longitudinal strain"></div>
      <div class="glossary__entry" id="g-deroa" data-glossary-group="Δ" data-glossary-search="ΔEROA"></div>
      <div class="glossary__entry" id="g-missing"></div></dl>`;
  const filter = required(document.querySelector<HTMLInputElement>('[data-glossary-filter]'));
  const tools = required(document.querySelector<HTMLElement>('[data-glossary-tools]'));
  const count = required(document.querySelector<HTMLElement>('[data-glossary-count]'));
  const letter = required(document.querySelector<HTMLAnchorElement>('[data-glossary-letter="E"]'));
  const visible = () =>
    [...document.querySelectorAll<HTMLElement>('.glossary__entry')].filter((el) => !el.hidden).map((el) => el.id);
  const search = (value: string) => {
    filter.value = value;
    filter.dispatchEvent(new Event('input'));
  };
  const entry = required(document.getElementById('g-gls'));
  const scroll = vi.fn();
  entry.scrollIntoView = scroll;
  const { foldGlossary } = await import('./glossary-filter');
  expect(foldGlossary('  Ｅ/e’  ')).toBe("e/e'");
  expect(tools.hidden).toBe(false);
  expect(visible()).toHaveLength(5);
  search("E/e'");
  expect(visible()).toEqual(['g-ee']);
  expect(count.textContent).toBe('1 of 5 terms');
  expect(letter.getAttribute('href')).toBe('#g-ee');
  expect(required(document.querySelector<HTMLElement>('[data-glossary-letter="G"]')).hidden).toBe(true);
  search('global LONGITUDINAL');
  expect(visible()).toEqual(['g-gls']);
  search('δeroa');
  expect(visible()).toEqual(['g-deroa']);
  search('not a glossary term');
  expect(count.textContent).toBe('0 of 5 terms');
  expect(visible()).toEqual([]);
  history.replaceState(null, '', '#g-gls');
  window.dispatchEvent(new Event('hashchange'));
  expect(visible()).toHaveLength(5);
  expect(filter.value).toBe('');
  expect(scroll).toHaveBeenCalledWith({ block: 'start' });
  search('E/A');
  history.replaceState(null, '', '#g-gls');
  window.dispatchEvent(new Event('pageshow'));
  expect(visible()).toHaveLength(5);
  expect(scroll).toHaveBeenCalledTimes(2);
  history.replaceState(null, '', '#not-a-term');
  window.dispatchEvent(new Event('hashchange'));
  expect(scroll).toHaveBeenCalledTimes(2);
});
it('does not require glossary markup on a page without the component', async () => {
  vi.resetModules();
  document.body.innerHTML = '';
  await expect(import('./glossary-filter')).resolves.toBeDefined();
});
it('handles an absent count region without throwing', async () => {
  vi.resetModules();
  document.body.innerHTML = '<div data-glossary-tools hidden><input data-glossary-filter></div>';
  await import('./glossary-filter');
  required(document.querySelector('[data-glossary-filter]')).dispatchEvent(new Event('input'));
  expect(required(document.querySelector<HTMLElement>('[data-glossary-tools]')).hidden).toBe(false);
});
it('ranks registered labels ahead of incidental substrings', async () => {
  const { glossaryMatch } = await import('./glossary-filter');
  expect(glossaryMatch('AR', 'AR', '', '')?.rank).toBe(5);
  expect(glossaryMatch('AR', 'Other', '', 'AR')?.rank).toBe(4);
  expect(glossaryMatch('AR', 'Cardiac', '', '')?.rank).toBe(1);
  expect(glossaryMatch('AR', 'Other', '', '')).toBeUndefined();
});
