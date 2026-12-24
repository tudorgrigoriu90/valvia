// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { initReviewedAnatomy } from './reviewed-anatomy';
const q = (selector: string) => {
  const e = document.querySelector<HTMLElement>(selector);
  if (!e) throw new Error('test fixture ' + selector);
  return e;
};
it('controls exact frame regions, labels and manual reveal without inferring answers', () => {
  document.body.innerHTML =
    '<section data-viewer><button data-frame="01A" aria-pressed="true">A</button><button data-mode="explore" aria-pressed="true">Explore</button><section data-reviewed-anatomy><select data-label-level><option value="essential">Essential</option><option value="off">Off</option><option value="detail">Detailed</option><option value="custom">Custom</option></select><button data-clear-structure>Clear</button><p data-structure-status></p><div data-label-frame="01A"><svg><g data-region="r1" data-level="essential"></g><g data-region="r2" data-level="detail"></g></svg><button data-select-region="r2">Select detail</button></div><div data-label-frame="01B" hidden><svg><g data-region="r3" data-level="essential"></g></svg></div></section><section data-reviewed-practice hidden><section data-quiz-frame="01A"><button data-quiz-reveal>Reveal</button><p data-quiz-answer hidden>Answer</p><button data-quiz-retry>Retry</button></section></section></section>';
  const viewer = q('[data-viewer]');
  initReviewedAnatomy(viewer);
  expect(q('[data-region="r2"]').hasAttribute('hidden')).toBe(true);
  q('[data-select-region="r2"]').click();
  expect(q('[data-region="r2"]').hasAttribute('hidden')).toBe(false);
  const level = q('[data-label-level]') as HTMLSelectElement;
  level.value = 'off';
  level.dispatchEvent(new Event('change'));
  expect(q('[data-region="r1"]').hasAttribute('hidden')).toBe(true);
  level.value = 'detail';
  level.dispatchEvent(new Event('change'));
  expect(q('[data-region="r1"]').hasAttribute('hidden')).toBe(false);
  q('[data-clear-structure]').click();
  expect(q('[data-region="r2"]').dataset.selected).toBe('false');
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01B' } }));
  expect(q('[data-label-frame="01A"]').hidden).toBe(true);
  expect(q('[data-label-frame="01B"]').hidden).toBe(false);
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01A' } }));
  viewer.dispatchEvent(new CustomEvent('imagingmodechange', { detail: { mode: 'practice' } }));
  expect(q('[data-reviewed-anatomy]').hidden).toBe(true);
  expect(q('[data-reviewed-practice]').hidden).toBe(false);
  q('[data-quiz-reveal]').click();
  expect(q('[data-quiz-answer]').hidden).toBe(false);
  q('[data-quiz-retry]').click();
  expect(q('[data-quiz-answer]').hidden).toBe(true);
});
