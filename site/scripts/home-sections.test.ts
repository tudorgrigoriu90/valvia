// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { HOME_SECTIONS } from '../../core/site/home-registry';
import { parseHomeState } from './home-sections';
it('restores independent boolean flags only, without coercion', () => {
  for (const references of [false, true])
    for (const atlas of [false, true]) {
      expect(parseHomeState({ references, atlas, unexpected: 'ignored' })).toMatchObject({ references, atlas });
    }
  expect(parseHomeState(null)).toMatchObject({ references: false, atlas: false });
  expect(parseHomeState('true')).toMatchObject({ references: false, atlas: false });
  expect(parseHomeState({ references: 'true', atlas: 1 })).toMatchObject({ references: false, atlas: false });
  expect(parseHomeState({ atlas: true })).toMatchObject({ references: false, atlas: true });
});

it('all ten known sections default independently to closed; corrupt flags ignored', () => {
  expect(Object.keys(parseHomeState(null))).toEqual(HOME_SECTIONS.map((s) => s.key));
  expect(Object.values(parseHomeState(null))).toEqual(Array(10).fill(false));
  expect(parseHomeState({ 'minimum-dataset': true, 'echo-pitfalls': 'true' })).toMatchObject({
    'minimum-dataset': true,
    'echo-pitfalls': false,
  });
});
