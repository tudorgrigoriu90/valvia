import { expect, it } from 'vitest';
import { candidateMethodsForView, candidateFramesForMethod, validOrigin } from './legacy-bindings';
it('maps only exact candidate frames, preserves both LAVI focused views, rejects age and phase mismatches', () => {
  expect(candidateFramesForMethod('lavi-biplane-adult')).toEqual([['15B'], ['16B']]);
  expect(candidateMethodsForView('09')).toEqual([]);
  expect(candidateMethodsForView('46')).toEqual([]);
  expect(validOrigin('lvedd-2d-plax-adult', '01B')).toBe(true);
  expect(validOrigin('lvedd-2d-plax-adult', '01C')).toBe(false);
  expect(validOrigin('lvedd-2d-plax-adult', '46A')).toBe(false);
  expect(validOrigin('lavi-biplane-adult', '15A')).toBe(false);
  expect(validOrigin('lavi-biplane-adult', '16B')).toBe(true);
  expect(candidateFramesForMethod('unknown')).toEqual([]);
});
