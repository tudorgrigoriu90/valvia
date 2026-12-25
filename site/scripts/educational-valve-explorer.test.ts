// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest';
const markup = `<section data-educational-explorer><input type="checkbox" data-lesion="AS"><input type="checkbox" data-lesion="TR"><input type="checkbox" data-lesion="MR"><input type="checkbox" data-lesion="AR"><p data-pair-status></p><div data-pair-options></div><section data-selection-warnings><ul data-warning-list></ul></section><button data-pair-reset>Reset</button>${['AS+TR', 'AS+MR', 'AR+MR'].map((key) => `<article data-pair-card="${key}"><p data-demo-label>Demo</p><button data-path="both">Both</button><button data-path="A">A</button><button data-path="B">B</button><button data-target="AS">AS</button><button data-target="TR">TR</button><p data-path-status></p><div data-branch="A">One</div><div data-branch="B">Two</div><p data-direction="AS">Caution one</p><p data-direction="TR">Caution two</p></article>`).join('')}</section>`;
const pick = (s: string) => {
  const e = document.querySelector<HTMLElement>(s);
  if (!e) throw new Error('Missing fixture ' + s);
  return e;
};
const click = (s: string) => {
  pick(s).click();
};
beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = markup;
  history.replaceState(null, '', '/');
});
it('default demo, branch and direction focus, reset, invalid and multiple selection retain comparisons', async () => {
  await import('./educational-valve-explorer');
  const card = '[data-pair-card="AS+TR"]';
  expect(pick(card).hidden).toBe(false);
  expect(pick('[data-pair-card="AS+MR"]').hidden).toBe(true);
  expect(pick(card + ' [data-demo-label]').hidden).toBe(false);
  click(card + ' [data-path="A"]');
  expect(pick(card + ' [data-branch="A"]').dataset.highlight).toBe('true');
  expect(pick(card + ' [data-branch="B"]').dataset.highlight).toBe('false');
  click(card + ' [data-target="AS"]');
  expect(pick(card + ' [data-direction="AS"]').dataset.highlight).toBe('true');
  click(card + ' [data-path="both"]');
  expect(pick(card + ' [data-path-status]').textContent).toContain('Both paths');
  click('[data-lesion="AS"]');
  expect(pick('[data-pair-status]').textContent).toContain('Choose another');
  click('[data-lesion="TR"]');
  expect(pick(card).hidden).toBe(false);
  expect(pick(card + ' [data-demo-label]').hidden).toBe(true);
  click('[data-lesion="MR"]');
  expect(pick('[data-selection-warnings]').hidden).toBe(false);
  expect(pick('[data-warning-list]').children).toHaveLength(3);
  expect(pick('[data-warning-list]').textContent).toContain('unavailable');
  click('[data-pair-options] button:first-child');
  expect(location.search).toContain('pair=AS%2CMR');
  expect(pick('[data-pair-card="AS+MR"]').hidden).toBe(false);
  click('[data-pair-reset]');
  expect(location.search).toBe('');
  expect(pick(card).hidden).toBe(false);
  expect(document.activeElement).toBe(pick('[data-lesion="AS"]'));
  history.replaceState(null, '', '/?lesions=bad');
  dispatchEvent(new PopStateEvent('popstate'));
  expect(pick(card).hidden).toBe(true);
  expect(pick('[data-pair-status]').textContent).toContain('valid lesions');
  history.replaceState(null, '', '/?target=AS&coexisting=TR');
  dispatchEvent(new PopStateEvent('popstate'));
  expect(pick(card).hidden).toBe(false);
  expect(pick(card + ' [data-target="AS"]').getAttribute('aria-pressed')).toBe('true');
});
it('missing root does nothing', async () => {
  document.body.innerHTML = '';
  await import('./educational-valve-explorer');
  expect(document.body.children).toHaveLength(0);
});
