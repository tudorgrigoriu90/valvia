import { describe, expect, it } from 'vitest';
import { navigationEntries, categories } from './atlas-navigation';
import { atlasNavigation, atlasIndex } from './tte-atlas';
import { releaseRehearsal } from './release-rehearsal';
describe('Atlas visible navigation projection', () => {
  it('maps all approved entries into both tabs, with unique clinical anchors and aliases', () => {
    const data = atlasNavigation();
    const visible = atlasIndex().map((row) => ({
      id: row.id,
      title: row.title,
      context: row.population,
      href: row.route,
      draft: false,
      modalities: ['TTE'] as const,
    }));
    const entries = navigationEntries(visible, data);
    expect(entries).toHaveLength(164);
    expect(new Set(entries.map((row) => row.href)).size).toBe(164);
    for (const tab of ['clinical', 'technique'] as const) {
      const ids = data.categories[tab].map(([key]) => key);
      expect(ids).toHaveLength(tab === 'clinical' ? 19 : 14);
      expect(new Set(entries.flatMap((e) => e[tab]))).toEqual(new Set(ids));
    }
    expect(entries.find((e) => e.id === 'lv-linear-2d-psax-paediatric')?.clinical).toContain('paediatric');
    expect(entries.find((e) => e.id === 'mitral-dvi')?.aliases).toContain('F06');
    expect(entries.find((e) => e.id === 'prosthetic-tr-colour')?.aliases).toContain('V21');
    const invalid = { ...data, seed: data.seed.slice(1) };
    expect(() => navigationEntries(visible, invalid)).toThrow('Unmapped');
  });
  it('preserves the independent rehearsal methods in both modes; private or unknown IDs fail closed', () => {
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
