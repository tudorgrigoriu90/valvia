/** Build-time clinical navigation inventory, intentionally outside the public directory. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { measurementLinks } from '../../site/lib/measurement-links';
import { getContent } from '../../site/lib/content';
import { publicMethod } from '../../core/measurements/reference-join';
import { buildCoverageInventory } from '../../core/imaging/coverage';
const report = measurementLinks();
const counts = new Map<string, number>();
for (const occurrence of report.occurrences)
  counts.set(occurrence.parameter, (counts.get(occurrence.parameter) ?? 0) + 1);
const sorted = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
const orphanMethods = [...getContent().bundle.measurements.values()]
  .filter(publicMethod)
  .filter((e) => !report.reverse.has(e.method.id))
  .map((e) => e.method.id);
const data = {
  registeredParameters: report.registeredParameters,
  occurrences: report.occurrences.length,
  uniqueParameters: counts.size,
  linkedOccurrences: report.forward.size,
  byParameter: sorted.map(([parameter, occurrences]) => ({
    parameter,
    occurrences,
    linked: [...report.forward.values()].filter((edges) => edges[0]?.occurrence.parameter === parameter).length,
  })),
  forward: [...report.forward].map(([key, edges]) => ({ key, methods: edges.map((e) => e.method.method.id) })),
  gaps: report.gaps.sort(
    (a, b) => (counts.get(b.parameter) ?? 0) - (counts.get(a.parameter) ?? 0) || a.key.localeCompare(b.key),
  ),
  orphanMethods,
};
mkdirSync('.valvia-reports', { recursive: true });
writeFileSync(
  '.valvia-reports/imaging-inventory.json',
  JSON.stringify(buildCoverageInventory(getContent().bundle, report), null, 2) + '\n',
);
writeFileSync('.valvia-reports/measurement-links.json', JSON.stringify(data, null, 2) + '\n');
process.stdout.write(
  `Measurement join: ${String(data.linkedOccurrences)}/${String(data.occurrences)} eligible mapped occurrences; ${String(orphanMethods.length)} orphan public methods\n`,
);
