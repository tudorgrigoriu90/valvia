import { withBase } from '../../core/site/base-path';
import { loadFinderIndex } from './finder-index';
import { finderRowLabel, finderContext, matchFinder } from './finder-model';
import type { ResultItem } from './search-model';

export async function findCatalogueSearchItems(query: string): Promise<ResultItem[]> {
  if (!/[a-z\d]/i.test(query)) return [];
  const models = await loadFinderIndex();
  const base = document.documentElement.dataset.base ?? '/';
  return matchFinder(models, query)
    .filter((match) => match.named || match.manufacturerMatch === true)
    .flatMap(({ model, rows, requestedSize, missingSize }) => {
      const url = withBase(base, model.href);
      const context = 'Adults · ' + finderContext(model);
      if (requestedSize !== undefined && rows.length > 0) {
        return rows.map((row) => ({
          title: model.displayName,
          age: 'adult',
          context,
          sources: row.evidenceRefs.join('; '),
          url: `${url}#${row.anchor}`,
          size: rows.length === 1 ? `${requestedSize} mm row` : finderRowLabel(row),
        }));
      }
      return [
        {
          title: model.displayName,
          age: 'adult',
          context,
          sources: '',
          url,
          size: missingSize ? `No ${requestedSize ?? ''} mm row in this table: all sizes shown` : '',
        },
      ];
    });
}
