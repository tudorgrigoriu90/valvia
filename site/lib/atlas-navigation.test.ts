import { describe, expect, it } from 'vitest';
import { navigationEntries, categories } from './atlas-navigation';
import { releaseRehearsal } from './release-rehearsal';
describe('Atlas visible navigation projection', () => {
  it('covers exactly the published methods in both modes; private or unknown IDs fail closed', () => {
    const release = releaseRehearsal();
    if (!release) throw new Error('Expected published draft in this checkout');
    const visible = release.methods.map((m) => ({
      id: m.id,
      title: m.title,
      context: m.population,
      href: '/measurement-atlas/' + m.id + '/',
      draft: true,
      modalities: ['TTE'] as const,
    }));
    const entries = navigationEntries(visible);
    expect(entries).toHaveLength(19);
    for (const tab of ['clinical', 'technique'] as const) {
      const groups = categories[tab]
        .map(([key]) => entries.filter((e) => e[tab].includes(key)))
        .filter((g) => g.length);
      expect(groups.length).toBe(tab === 'clinical' ? 10 : 7);
      expect(groups.flat().length).toBe(tab === 'clinical' ? 24 : 28);
      expect(new Set(groups.flat().map((e) => e.id))).toEqual(new Set(visible.map((e) => e.id)));
    }
    const first = visible[0];
    if (!first) throw new Error('empty');
    expect(() => navigationEntries([first, first])).toThrow('Duplicate');
    expect(() => navigationEntries([{ ...first, id: 'withheld-unmapped' }])).toThrow('Unmapped');
    expect(navigationEntries([first]).map((e) => e.id)).toEqual([first.id]);
  });
});
