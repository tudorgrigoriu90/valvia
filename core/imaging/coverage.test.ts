import { describe, expect, it } from 'vitest';
import { getContent } from '../../site/lib/content';
import { measurementLinks } from '../../site/lib/measurement-links';
import { buildCoverageInventory } from './coverage';

describe('complete imaging coverage inventory', () => {
  it('accounts for every registered parameter and every stored reference cell without inventing method matches', () => {
    const { bundle } = getContent();
    const join = measurementLinks();
    const report = buildCoverageInventory(bundle, join);
    expect(report.parameters.map((p) => p.id)).toEqual([...bundle.parameters.keys()].sort());
    expect(report.parameters.every((p) => p.disposition && p.reason)).toBe(true);
    expect(report.parameters.filter((p) => p.registryMethodNote).length).toBe(
      [...bundle.parameters.values()].filter((p) => p.method).length,
    );
    expect(report.referenceOccurrences).toEqual(join.occurrences.map((o) => o.key).sort());
    expect(report.occurrenceDetails.map((o) => o.key)).toEqual(report.referenceOccurrences);
    expect(report.linkedOccurrenceKeys).toEqual([...join.forward.keys()].sort());
    expect(report.cells.length).toBeGreaterThan(report.referenceOccurrences.length);
    expect(report.cells.some((c) => c.kind === 'prosthetic')).toBe(true);
    expect(new Set(report.cells.map((c) => c.key)).size).toBe(report.cells.length);
    expect(report.manualMappings.some((entry) => entry.kind === 'algorithm')).toBe(true);
    expect(report.manualMappings.some((entry) => entry.kind === 'note')).toBe(true);
    expect(report.parameters.filter((p) => p.disposition === 'legacy-preview').map((p) => p.id)).toEqual([
      'la-volume-index',
      'lvedd',
      'tapse',
    ]);
    expect(report.unclassifiedParameters).toEqual([]);
    expect(report.invalidEdges).toEqual([]);
  });
});
