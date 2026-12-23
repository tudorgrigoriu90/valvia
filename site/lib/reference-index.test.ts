import { describe, expect, it } from 'vitest';
import { pathwayIndex, sourceUses } from './reference-index';
describe('reference navigation indexes', () => {
  it('indexes each published pathway exactly once, including parallel endocarditis', () => {
    const entries = pathwayIndex();
    expect(entries).toHaveLength(34);
    expect(new Set(entries.map((entry) => entry.path)).size).toBe(entries.length);
    expect(entries.filter((entry) => entry.path.includes('diastolic-special-populations'))).toHaveLength(3);
    expect(entries.every((entry) => entry.age !== 'unknown' && entry.source.length > 0)).toBe(true);
  });
  it('groups locators by stable source and section without duplicate destinations', () => {
    const entries = sourceUses();
    expect(entries.size).toBeGreaterThan(10);
    for (const uses of entries.values()) {
      expect(new Set(uses.map((use) => use.path)).size).toBe(uses.length);
      expect(uses.every((use) => use.locators.length > 0)).toBe(true);
    }
  });
});
