import { expect, it } from 'vitest';
import { measurementLinks } from './measurement-links';
it('joins the three exact pilot occurrences only; exact TAPSE later block has its own reverse target', () => {
  const joined = measurementLinks();
  expect([...joined.forward.keys()]).toEqual([
    'lv-dimensions-and-volumes/normal-values-2d/p-lvedd',
    'left-atrium/la-volume-grading/p-la-volume-index',
    'rv-systolic-function/ase-2025-grading/ase-2025-grading--tapse--1',
  ]);
  expect(joined.reverse.get('tapse-mmode-adult')?.[0]?.occurrence.anchor).toBe('ase-2025-grading--tapse--1');
  expect(joined.occurrences.length).toBeGreaterThan(600);
  expect(joined.gaps.some((g) => g.key.includes('children-la-volume') && g.parameter === 'la-volume-index')).toBe(true);
});
