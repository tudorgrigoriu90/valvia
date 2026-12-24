// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const block = (
  id: string,
) => `<section id="${id}" data-local-age-group="${id}" data-age-scope="both"><fieldset data-local-age-control hidden>
<label><input data-local-age-choice type="radio" name="${id}" value="adult">Adults</label>
<label><input data-local-age-choice type="radio" name="${id}" value="paediatric">Children</label></fieldset>
<p id="${id}-a" data-age-content="adult">Adult</p><p id="${id}-p" data-age-content="paediatric">Paediatric</p><div data-decision-tree></div></section>`;
const record = () => vi.spyOn(window, 'addEventListener');
let win: ReturnType<typeof record>;
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  history.replaceState(null, '', '/valvia/');
  document.body.innerHTML = block('one') + block('two');
  win = record();
});
afterEach(() => {
  for (const args of win.mock.calls) window.removeEventListener(...args);
  vi.restoreAllMocks();
});
describe('local population selections', () => {
  it('ignores legacy storage, keeps independent choices and resets only the changed dataset', async () => {
    localStorage.setItem('valvia.category', 'paediatric');
    localStorage.setItem('valvia.age-group', 'paediatric');
    await import('./local-scope');
    const one = document.getElementById('one');
    const two = document.getElementById('two');
    if (!one || !two) throw new Error('fixture missing');
    expect(one.dataset.localAge).toBe('adult');
    expect(two.dataset.localAge).toBe('adult');
    const reset = vi.fn();
    const other = vi.fn();
    one.querySelector('[data-decision-tree]')?.addEventListener('dt-reset', reset);
    two.querySelector('[data-decision-tree]')?.addEventListener('dt-reset', other);
    const input = one.querySelector<HTMLInputElement>('input[value=paediatric]');
    if (!input) throw new Error('fixture missing');
    input.click();
    expect(one.dataset.localAge).toBe('paediatric');
    expect(two.dataset.localAge).toBe('adult');
    expect(reset).toHaveBeenCalledOnce();
    expect(other).not.toHaveBeenCalled();
    expect(location.search).toBe('?section=one&age=paediatric');
    expect(localStorage.getItem('valvia.category')).toBe('paediatric');
    expect(document.documentElement.dataset.ageGroup).toBeUndefined();
  });
  it('reveals exact deep-linked row and refuses invalid or conflicting explicit scope', async () => {
    history.replaceState(null, '', '/valvia/#one-p');
    const { revealLocalTarget } = await import('./local-scope');
    const one = document.getElementById('one');
    if (!one) throw new Error('fixture missing');
    expect(one.dataset.localAge).toBe('paediatric');
    history.replaceState(null, '', '?section=one&age=adult#one-p');
    expect(revealLocalTarget(document.getElementById('one-p'))).toBe(false);
    expect(one.hasAttribute('data-scope-unavailable')).toBe(true);
    history.replaceState(null, '', '?section=invalid&age=paediatric#one-p');
    expect(revealLocalTarget(document.getElementById('one-p'))).toBe(false);
    history.replaceState(null, '', '/valvia/#one-p');
    expect(revealLocalTarget(document.getElementById('one-p'))).toBe(true);
    expect(one.hasAttribute('data-scope-unavailable')).toBe(false);
  });
});
