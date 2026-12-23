/** Public lookup labels only, never the numerical reference values or a clinical equivalence mapping. */
export interface FinderRow {
  anchor: string;
  displaySize: string;
  indexedSizeMm?: string | undefined;
  setting?: string | undefined;
  cohort?: string | undefined;
  visit?: string | undefined;
  evidenceRefs: string[];
}

export interface FinderModel {
  id: string;
  href: string;
  position: string;
  type: string;
  manufacturer: string;
  displayName: string;
  aliases: string[];
  rows: FinderRow[];
}

export interface FinderFilters {
  position?: string | undefined;
  type?: string | undefined;
  manufacturer?: string | undefined;
  size?: string | undefined;
}

export interface FinderMatch {
  model: FinderModel;
  rows: FinderRow[];
  requestedSize?: string | undefined;
  missingSize: boolean;
  conflict: boolean;
  /** A query matched an actual model name/alias, not merely a filter. */
  named: boolean;
  manufacturerMatch?: boolean | undefined;
}

const tokens = (s: string): string[] =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/(\d)mm\b/g, '$1 mm')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

const compact = (s: string): string => tokens(s).join('');

const positions = ['aortic', 'mitral', 'tricuspid', 'pulmonary'];
const types = ['bioprosthetic', 'mechanical', 'transcatheter'];
const equal = (left: string, right: string): boolean => compact(left) === compact(right);

interface Span {
  start: number;
  length: number;
  score: number;
}

/** Require complete token spans; punctuation and spacing are insignificant but substrings are not aliases. */
function findSpan(words: string[], aliases: readonly string[]): Span | undefined {
  const keys = new Set(aliases.map(compact).filter(Boolean));
  let best: Span | undefined;
  for (let start = 0; start < words.length; start++) {
    let candidate = '';
    for (let end = start; end < words.length; end++) {
      candidate += words[end] ?? '';
      if (keys.has(candidate) && (best === undefined || candidate.length > best.score)) {
        best = { start, length: end - start + 1, score: candidate.length };
      }
    }
  }
  return best;
}

function removeSpan(words: string[], span: Span): string[] {
  return words.filter((_, i) => i < span.start || i >= span.start + span.length);
}

/** Match a known model first, then interpret only the remaining, unambiguous size token.
 * Model codes and numeric model generations can never become sizes.
 */
export function matchFinder(models: readonly FinderModel[], query: string, filters: FinderFilters = {}): FinderMatch[] {
  const words = tokens(query.slice(0, 256));
  if (
    new Set(words.filter((word) => positions.includes(word))).size > 1 ||
    new Set(words.filter((word) => types.includes(word))).size > 1
  )
    return [];
  const requestedPosition = words.find((word) => positions.includes(word));
  const requestedType = words.find((word) => types.includes(word));
  if (
    (requestedPosition !== undefined && filters.position && requestedPosition !== filters.position) ||
    (requestedType !== undefined && filters.type && requestedType !== filters.type)
  )
    return [];
  const position = requestedPosition ?? filters.position;
  const type = requestedType ?? filters.type;
  // Strip qualifiers only after preserving possible name spans such as "SAPIEN (pulmonary position)".
  const unqualified = words.filter((w) => w !== requestedPosition && w !== requestedType && w !== 'position');
  const matches: (FinderMatch & { score: number })[] = [];
  for (const model of models) {
    if (position && !equal(model.position, position)) continue;
    if (type && !equal(model.type, type)) continue;
    if (filters.manufacturer && !equal(model.manufacturer, filters.manufacturer)) continue;
    const complete = findSpan(words, model.aliases);
    const bare = findSpan(unqualified, model.aliases);
    const useComplete = complete !== undefined && (bare === undefined || complete.score >= bare.score);
    const span = useComplete ? complete : bare;
    const sourceWords = useComplete ? words : unqualified;
    let residual = span === undefined ? [...unqualified] : removeSpan(sourceWords, span);
    residual = residual.filter((w) => w !== requestedPosition && w !== requestedType && w !== 'position');
    const manufacturer = findSpan(residual, [
      model.manufacturer,
      ...(model.manufacturer === 'St. Jude Medical' ? ['SJM'] : []),
    ]);
    if (manufacturer !== undefined) residual = removeSpan(residual, manufacturer);
    const named = span !== undefined;
    // A qualified browse can match manufacturer or size alone, but no arbitrary descriptive words.
    if (!named && residual.length > 0 && !/^\d+$/.test(residual[0] ?? '')) continue;
    const sizeWords = residual.filter((word) => word !== 'mm');
    let typedSize: string | undefined;
    let label: string | undefined;
    if (sizeWords.length === 1 && /^\d+$/.test(sizeWords[0] ?? '')) typedSize = sizeWords[0];
    else if (sizeWords.length > 0) {
      // Only labels actually printed in the relevant table may match; no range expansion.
      const candidate = sizeWords.join('');
      if (!named || !model.rows.some((row) => compact(row.displaySize) === candidate)) continue;
      label = candidate;
    }
    const selectedSize = filters.size === '' ? undefined : filters.size;
    const conflict =
      selectedSize !== undefined &&
      ((typedSize !== undefined && typedSize !== selectedSize) ||
        (label !== undefined &&
          !model.rows.some((row) => compact(row.displaySize) === label && row.indexedSizeMm === selectedSize)));
    const requestedSize = conflict ? typedSize : (typedSize ?? selectedSize);
    const rows = conflict
      ? []
      : model.rows.filter(
          (row) =>
            (requestedSize === undefined || row.indexedSizeMm === requestedSize) &&
            (label === undefined || compact(row.displaySize) === label),
        );
    if (!named && requestedSize !== undefined && rows.length === 0 && !conflict) continue;
    matches.push({
      model,
      rows,
      requestedSize,
      missingSize: !conflict && requestedSize !== undefined && rows.length === 0,
      conflict,
      named,
      manufacturerMatch: manufacturer !== undefined,
      score: span?.score ?? 0,
    });
  }
  // Prefer the longest complete alias, not a shorter model name with coincidentally matching digits.
  const maxScore = Math.max(0, ...matches.map(({ score }) => score));
  return matches
    .filter(({ score }) => score === maxScore)
    .sort(
      (a, b) =>
        a.model.position.localeCompare(b.model.position, 'en') ||
        a.model.manufacturer.localeCompare(b.model.manufacturer, 'en') ||
        a.model.displayName.localeCompare(b.model.displayName, 'en') ||
        a.model.id.localeCompare(b.model.id, 'en'),
    )
    .map(({ model, rows, requestedSize, missingSize, conflict, named, manufacturerMatch }) => ({
      model,
      rows,
      requestedSize,
      missingSize,
      conflict,
      named,
      manufacturerMatch,
    }));
}

export const finderRowLabel = (row: FinderRow): string =>
  [
    ...new Set(
      [
        row.displaySize,
        row.setting,
        row.visit && row.setting?.split(/[:;·]/).some((part) => part.trim() === row.visit) ? undefined : row.visit,
        row.cohort,
      ].filter((s): s is string => Boolean(s)),
    ),
  ].join(' · ');

export const finderContext = (model: FinderModel): string =>
  [model.position, model.type]
    .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
    .concat(model.manufacturer)
    .join(' · ');
