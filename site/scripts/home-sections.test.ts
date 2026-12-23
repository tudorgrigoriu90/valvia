// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { parseHomeState } from './home-sections';
it('restores independent boolean flags only, without coercion', () => {
  for (const references of [false, true])
    for (const atlas of [false, true]) {
      expect(parseHomeState({ references, atlas, unexpected: 'ignored' })).toEqual({ references, atlas });
    }
  expect(parseHomeState(null)).toEqual({ references: false, atlas: false });
  expect(parseHomeState('true')).toEqual({ references: false, atlas: false });
  expect(parseHomeState({ references: 'true', atlas: 1 })).toEqual({ references: false, atlas: false });
  expect(parseHomeState({ atlas: true })).toEqual({ references: false, atlas: true });
});
