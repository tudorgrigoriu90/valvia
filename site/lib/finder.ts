/** Build-time projection of catalogue rows. All reference values remain on their original pages. */
import { createHash } from 'node:crypto';
import { modelTable, sizeIndex, tableSections } from '../../core/prosthetics/catalogue';
import { contentVersion } from '../../core/site/version';
import { describeLocator } from '../../core/values/criteria';
import type { FinderModel } from '../scripts/finder-model';
import { cataloguePath, getCatalogue } from './catalogue';
import { getContent } from './content';

let cached: { version: string; json: string; models: FinderModel[] } | undefined;

export function getFinderIndex(): { version: string; json: string; models: FinderModel[] } {
  if (cached !== undefined) return cached;
  const catalogue = getCatalogue();
  const { bundle } = getContent();
  const models: FinderModel[] =
    catalogue?.pages.flatMap((page) => {
      const valve = page.valve;
      if (page.kind !== 'model' || valve === undefined) return [];
      const table = modelTable(valve, bundle.parameters);
      const sizes = new Map(
        sizeIndex(table.rows)
          .split(';')
          .filter(Boolean)
          .map((pair) => {
            const [size, anchor] = pair.split('=');
            return [anchor, size] as const;
          }),
      );
      const rows = (tableSections(table.rows)?.flatMap((section) => section.rows) ?? table.rows).map((row) => {
        const values = valve.sizes
          .filter((size) => size.size === row.rawSize)
          .flatMap((size) => size.values)
          .filter((value) => value.setting === row.setting);
        const visits = [...new Set(values.flatMap((value) => value.studyObservation?.visit ?? []))];
        const cohorts = [
          ...new Set(
            values.flatMap((value) =>
              value.population.ageGroup === 'mixed-study-cohort' ? [value.population.cohortDescription] : [],
            ),
          ),
        ];
        const evidenceRefs = [
          ...new Set(
            values.map((value) => {
              const source = bundle.sources.get(value.citation.source);
              return `${source?.shortTitle ?? source?.title ?? value.citation.source} · ${describeLocator(value.citation.locator)}`;
            }),
          ),
        ];
        return {
          anchor: row.id,
          displaySize: row.size,
          indexedSizeMm: sizes.get(row.id),
          setting: row.setting,
          cohort: cohorts.length > 0 ? cohorts.join('; ') : undefined,
          visit: visits.length > 0 ? visits.join('; ') : undefined,
          evidenceRefs,
        };
      });
      const aliases = [
        ...new Set(
          [
            valve.name,
            valve.model,
            ...(valve.aliases ?? []),
            // Presentation alias for the exact published label; not equivalence to a device model.
            ...(valve.id === 'aortic-edwards-magna-ease-3300tfx' ? ['Perimount Magna Ease'] : []),
            ...(valve.id === 'tricuspid-transcatheter-valve-in-valve-valve-in-ring'
              ? ['Valve-in-valve / valve-in-ring']
              : []),
          ].filter((alias): alias is string => alias !== undefined),
        ),
      ];
      return [
        {
          id: valve.id,
          href: cataloguePath(catalogue, page.segments),
          position: page.position.id,
          type: page.group?.id ?? '',
          manufacturer: page.manufacturer?.label ?? '',
          displayName: valve.name,
          aliases,
          rows,
        },
      ];
    }) ?? [];
  const json = JSON.stringify({ release: contentVersion(process.env), models });
  const version = createHash('sha256').update(json).digest('hex').slice(0, 20);
  cached = { version, json, models };
  return cached;
}

export const finderIndexPath = (): string => `finder-index/${getFinderIndex().version}.json`;
