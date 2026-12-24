// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { allCataloguePairs, catalogueKey } from '../../core/interactions/catalogue';
import { LESIONS } from '../../core/interactions/model';
const q = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error('test fixture missing ' + selector);
  return found;
};
const card = (a: string, b: string, key: string) =>
  `<article data-pair-card="${key}" hidden><p data-demo-label></p><button data-path="both">Both</button><button data-path="A">Path A</button><button data-path="B">Path B</button><span data-branch="A">Synthetic A</span><span data-branch="B">Synthetic B</span><p data-path-status></p><button data-target="${a}">Assess ${a}</button><button data-target="${b}">Assess ${b}</button><section data-direction="${a}">Synthetic direction ${a}</section><section data-direction="${b}">Synthetic direction ${b}</section><section data-review-id="${key}"><select data-review-direction="${a}" data-review-digest="synthetic-a"><option value="unreviewed">No</option><option value="reviewed">Reviewed</option></select><select data-review-direction="${b}" data-review-digest="synthetic-b"><option value="unreviewed">No</option></select><textarea data-review-comment></textarea></section></article>`;
function setup(search = '') {
  document.documentElement.dataset.privateAtlasPreview = 'true';
  history.replaceState(null, '', '/' + search);
  document.body.innerHTML = `<section data-private-explorer>${LESIONS.map(([id]) => `<input type="checkbox" data-lesion="${id}">`).join('')}<p data-pair-status></p><div data-pair-options></div><section data-selection-warnings hidden><ul data-warning-list></ul></section><button data-pair-reset>Reset</button>${allCataloguePairs()
    .map(([a, b]) => card(a, b, catalogueKey(a, b) ?? ''))
    .join(
      '',
    )}<input data-reviewer><input data-review-date type=date><input type=checkbox data-direction-signoff><button data-review-export>Export</button><textarea data-review-output></textarea></section>`;
}
afterEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
  delete document.documentElement.dataset.privateAtlasPreview;
});
it('private DOM preserves comparator, supports all eight lesions, resets focus and warnings', async () => {
  setup();
  await import('./private-valve-explorer');
  const demo = q('[data-pair-card="AS+TR"]');
  expect(demo.hidden).toBe(false);
  expect(q('[data-pair-card="AS+TR"] [data-demo-label]').hidden).toBe(false);
  q('[data-lesion="MR"]').click();
  expect(q('[data-pair-status]').textContent).toContain('Choose another');
  q('[data-lesion="AS"]').click();
  const active = q('[data-pair-card="AS+MR"]');
  expect(active.hidden).toBe(false);
  q('[data-pair-card="AS+MR"] [data-path="A"]').click();
  q('[data-pair-card="AS+MR"] [data-target="MR"]').click();
  expect(q('[data-pair-card="AS+MR"] [data-branch="A"]').dataset.highlight).toBe('true');
  expect(q('[data-pair-card="AS+MR"] [data-branch="B"]').hidden).toBe(false);
  expect(q('[data-pair-card="AS+MR"] [data-path-status]').textContent).toContain('MR');
  q('[data-lesion="TR"]').click();
  expect(q('[data-selection-warnings]').hidden).toBe(false);
  expect(q('[data-warning-list]').children).toHaveLength(3);
  expect(q('[data-pair-options]').children).toHaveLength(3);
  const button = [...q('[data-pair-options]').children].find((x) => x.textContent === 'AS + TR');
  if (!(button instanceof HTMLButtonElement)) throw new Error('missing pair');
  button.click();
  expect(demo.hidden).toBe(false);
  expect(q('[data-pair-card="AS+TR"] [data-path="both"]').getAttribute('aria-pressed')).toBe('true');
  for (const [id] of LESIONS) {
    const input = q('[data-lesion="' + id + '"]') as HTMLInputElement;
    if (!input.checked) input.click();
  }
  expect(q('[data-pair-options]').children).toHaveLength(28);
  q('[data-pair-reset]').click();
  expect(location.search).toBe('');
  expect(demo.hidden).toBe(false);
  expect(q('[data-selection-warnings]').hidden).toBe(true);
  history.replaceState(null, '', '/?lesions=AS&pair=MR,TR');
  window.dispatchEvent(new PopStateEvent('popstate'));
  expect(q('[data-pair-status]').textContent).toContain('valid');
  expect(demo.hidden).toBe(true);
});
it('legacy target preserves independent direction, portable export requires sign-off', async () => {
  setup('?target=MR&coexisting=AS');
  await import('./private-valve-explorer');
  expect(q('[data-pair-card="AS+MR"]').hidden).toBe(false);
  expect(q('[data-pair-card="AS+MR"] [data-target="MR"]').getAttribute('aria-pressed')).toBe('true');
  const output = q('[data-review-output]') as HTMLTextAreaElement;
  q('[data-review-export]').click();
  expect(output.value).toContain('sign-off');
  (q('[data-reviewer]') as HTMLInputElement).value = 'SME';
  (q('[data-review-date]') as HTMLInputElement).value = '2026-12-25';
  (q('[data-direction-signoff]') as HTMLInputElement).checked = true;
  q('[data-review-export]').click();
  expect(output.value).toContain('No direction');
  (q('[data-pair-card="AS+MR"] [data-review-direction="AS"]') as HTMLSelectElement).value = 'reviewed';
  q('[data-review-export]').click();
  const value = JSON.parse(output.value) as { records: unknown[]; publication: boolean };
  expect(value.records).toHaveLength(1);
  expect(value.publication).toBe(false);
});
