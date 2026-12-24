// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { initReviewedAnatomy } from './reviewed-anatomy';
const q = (selector: string) => {
  const e = document.querySelector<HTMLElement>(selector);
  if (!e) throw new Error('test fixture ' + selector);
  return e;
};
const fixture = () => {
  document.body.innerHTML = `<section data-viewer><button data-frame="01A" aria-pressed="true">A</button><button data-mode="explore" aria-pressed="true">Explore</button>
  <svg data-art-canvas><image data-frame-image/><g data-overlay-frame="01A"><g data-region="r1" data-structure="s1" data-level="essential" data-visibility="visible" data-confidence="high" aria-label="One"><polygon points="0,0 30,0 30,30 0,30"/></g><g data-region="r2" data-structure="s2" data-level="detail" data-visibility="visible" data-confidence="high" aria-label="Two"><polygon points="10,10 40,10 40,40 10,40"/></g></g><g data-overlay-frame="01B" data-hidden><g data-region="r3" data-structure="s2" data-level="detail" data-visibility="visible" data-confidence="high" aria-label="Two"><polygon points="0,0 30,0 30,30 0,30"/></g></g><g data-overlay-frame="01C" data-hidden></g></svg>
  <section data-reviewed-anatomy><select data-label-level><option value="essential">Essential</option><option value="off">Off</option><option value="detail">Detailed</option><option value="custom">Custom</option></select><button data-clear-structure>Clear</button><p data-structure-status></p><div data-label-frame="01A"><button data-select-region="r2">Select detail</button></div><div data-label-frame="01B" hidden><button data-select-region="r3">Select two</button></div></section>
  <section data-reviewed-practice hidden><p data-practice-count></p><section data-quiz-frame="01A" data-quiz-id="test" data-quiz-task="find-structure" data-quiz-region="r1"><p data-quiz-feedback></p><button data-quiz-reveal>Reveal</button><p data-quiz-answer hidden>Answer</p><button data-quiz-retry>Retry</button><button data-quiz-next>Next</button><button data-quiz-again>Mark</button></section><section data-quiz-frame="01A" data-quiz-id="other" data-quiz-task="name-highlighted" data-quiz-region="r2"><button data-quiz-choice="Answer2">Answer2</button><p data-quiz-expected>Answer2</p><p data-quiz-feedback></p><p data-quiz-answer hidden>Answer2</p></section><button data-quiz-retry-marked>Retry marked</button></section></section>`;
  const viewer = q('[data-viewer]');
  initReviewedAnatomy(viewer);
  return viewer;
};
it('keeps only an exactly reviewed structure across frames; hides overlays in practice', () => {
  const viewer = fixture();
  expect(q('[data-region="r2"]').hasAttribute('data-hidden')).toBe(true);
  q('[data-select-region="r2"]').click();
  expect(q('[data-region="r2"]').hasAttribute('data-hidden')).toBe(false);
  const level = q('[data-label-level]') as HTMLSelectElement;
  level.value = 'off';
  level.dispatchEvent(new Event('change'));
  expect(q('[data-region="r1"]').hasAttribute('data-hidden')).toBe(true);
  level.value = 'detail';
  level.dispatchEvent(new Event('change'));
  expect(q('[data-region="r1"]').hasAttribute('data-hidden')).toBe(false);
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01B' } }));
  expect(q('[data-label-frame="01A"]').hidden).toBe(true);
  expect(q('[data-label-frame="01B"]').hidden).toBe(false);
  expect(q('[data-region="r3"]').dataset.selected).toBe('true');
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01C' } }));
  expect(q('[data-region="r3"]').dataset.selected).toBe('false');
  expect(q('[data-structure-status]').textContent).toContain('Selection cleared');
  viewer.dispatchEvent(new CustomEvent('imagingframechange', { detail: { id: '01A' } }));
  viewer.dispatchEvent(new CustomEvent('imagingmodechange', { detail: { mode: 'practice' } }));
  expect(q('[data-reviewed-anatomy]').hidden).toBe(true);
  expect(q('[data-overlay-frame="01A"]').hasAttribute('data-hidden')).toBe(true);
  expect(q('[data-reviewed-practice]').hidden).toBe(false);
  q('[data-quiz-reveal]').click();
  expect(q('[data-quiz-answer]').hidden).toBe(false);
  q('[data-quiz-retry]').click();
  expect(q('[data-quiz-answer]').hidden).toBe(true);
});
it('hits the actual shared matrix and refuses overlapping hits; keyboard selects exact item', () => {
  fixture();
  const canvas = q('[data-art-canvas]');
  Object.defineProperty(canvas, 'getScreenCTM', { value: () => ({ a: 2, b: 0, c: 0, d: 2, e: 100, f: 50 }) });
  const level = q('[data-label-level]') as HTMLSelectElement;
  level.value = 'detail';
  level.dispatchEvent(new Event('change'));
  canvas.dispatchEvent(new MouseEvent('click', { clientX: 110, clientY: 60 }));
  expect(q('[data-region="r1"]').dataset.selected).toBe('true');
  canvas.dispatchEvent(new MouseEvent('click', { clientX: 140, clientY: 90 }));
  expect(q('[data-region="r1"]').dataset.selected).toBe('false');
  expect(q('[data-structure-status]').textContent).toContain('overlap');
  q('[data-region="r2"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(q('[data-region="r2"]').dataset.selected).toBe('true');
  q('[data-clear-structure]').click();
  expect(q('[data-region="r2"]').dataset.selected).toBe('false');
});

it('handles only reviewed exact spatial and named tasks; no ambiguous penalty and retry in memory', () => {
  const viewer = fixture();
  const canvas = q('[data-art-canvas]');
  Object.defineProperty(canvas, 'getScreenCTM', { value: () => ({ a: 2, b: 0, c: 0, d: 2, e: 100, f: 50 }) });
  viewer.dispatchEvent(new CustomEvent('imagingmodechange', { detail: { mode: 'practice' } }));
  canvas.dispatchEvent(new MouseEvent('click', { clientX: 140, clientY: 90 }));
  expect(q('[data-quiz-feedback]').textContent).toContain('Overlapping');
  expect(q('[data-quiz-answer]').hidden).toBe(true);
  canvas.dispatchEvent(new MouseEvent('click', { clientX: 110, clientY: 60 }));
  expect(q('[data-quiz-answer]').hidden).toBe(false);
  q('[data-quiz-again]').click();
  q('[data-quiz-next]').click();
  expect(q('[data-quiz-id="test"]').hidden).toBe(true);
  expect(q('[data-quiz-id="other"]').hidden).toBe(false);
  q('[data-quiz-choice]').click();
  expect(q('[data-quiz-id="other"] [data-quiz-answer]').hidden).toBe(false);
  q('[data-quiz-retry-marked]').click();
  expect(q('[data-quiz-id="test"]').hidden).toBe(false);
  expect(q('[data-quiz-answer]').hidden).toBe(true);
});
