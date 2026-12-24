import { matchFinder, type FinderFilters, type FinderMatch, type FinderModel } from './finder-model';

interface Token {
  value: string;
  start: number;
  end: number;
  offsets: number[];
}
/** Normalization with a map back to the original UTF-16 offsets, including diacritics. */
function lexical(text: string): Token[] {
  const tokens: Token[] = [];
  let current: Token | undefined;
  let offset = 0;
  for (const char of text) {
    for (const c of char.normalize('NFKD').toLowerCase().replace(/\p{M}/gu, '')) {
      if (/[a-z0-9]/.test(c)) {
        current ??= { value: '', start: offset, end: offset + char.length, offsets: [] };
        current.value += c;
        current.end = offset + char.length;
        current.offsets.push(offset + char.length);
      } else if (current) {
        tokens.push(current);
        current = undefined;
      }
    }
    offset += char.length;
  }
  if (current) tokens.push(current);
  return tokens;
}
const words = (s: string) => lexical(s).map((token) => token.value);
const normalized = (s: string) => words(s).join('');
interface Field {
  text: string;
  tokens: Token[];
  manufacturer: boolean;
  priority: number;
}
interface Indexed {
  model: FinderModel;
  fields: Field[];
}
const indexes = new WeakMap<readonly FinderModel[], Indexed[]>();
function index(models: readonly FinderModel[]): Indexed[] {
  let entries = indexes.get(models);
  if (!entries) {
    entries = models.map((model) => {
      const names = [...new Set([model.displayName, ...model.aliases])];
      const fields: Field[] = [
        ...names.map((text, priority) => ({ text, tokens: lexical(text), manufacturer: false, priority })),
        ...names.map((name, priority) => {
          const text = model.manufacturer + ' ' + name;
          return { text, tokens: lexical(text), manufacturer: false, priority: priority + names.length };
        }),
        { text: model.manufacturer, tokens: lexical(model.manufacturer), manufacturer: true, priority: 0 },
      ];
      return { model, fields };
    });
    indexes.set(models, entries);
  }
  return entries;
}
interface Hit {
  field: Field;
  start: number;
  end: number;
  rank: number;
}
function hit(field: Field, query: string[]): Hit | undefined {
  const last = query.at(-1);
  if (!last) return undefined;
  for (let i = 0; i + query.length <= field.tokens.length; i++) {
    const first = field.tokens[i],
      final = field.tokens[i + query.length - 1];
    if (!first || !final?.value.startsWith(last)) continue;
    if (query.slice(0, -1).some((term, j) => field.tokens[i + j]?.value !== term)) continue;
    const exact = i === 0 && query.length === field.tokens.length && final.value === last;
    return {
      field,
      start: first.start,
      end: final.offsets[last.length - 1] ?? final.end,
      rank: field.manufacturer ? 3 : exact ? 0 : i === 0 ? 1 : 2,
    };
  }
  return undefined;
}
export interface ModelSuggestion {
  model: FinderModel;
  matchText: string;
  start: number;
  end: number;
  match: FinderMatch;
  /** Exact public label and the original validated structured constraints; never a fuzzy equivalent. */
  resolveQuery: string;
}
const POS = ['aortic', 'mitral', 'tricuspid', 'pulmonary'];
const TYPE = ['bioprosthetic', 'mechanical', 'transcatheter'];
export function suggestModels(
  query: string,
  filters: FinderFilters,
  models: readonly FinderModel[],
): ModelSuggestion[] {
  const tokens = words(query.slice(0, 256).replace(/(\d)mm\b/gi, '$1 mm'));
  if (tokens.join('').length < 2 || /^(?:as|mr)$/i.test(tokens.join(''))) return [];
  const positions = [...new Set(tokens.filter((w) => POS.includes(w)))];
  const types = [...new Set(tokens.filter((w) => TYPE.includes(w)))];
  if (positions.length > 1 || types.length > 1) return [];
  const position = positions[0],
    type = types[0];
  if (
    (position && filters.position && position !== filters.position) ||
    (type && filters.type && type !== filters.type)
  )
    return [];
  const unqualified = tokens.filter((w) => w !== position && w !== type && w !== 'position');
  if (unqualified.length === 0 || (unqualified.length === 1 && /^\d{1,2}$/.test(unqualified[0] ?? ''))) return [];
  // Only an explicit trailing size can constrain partial discovery. Numeric model tokens and codes remain intact.
  let parts = unqualified;
  let typedSize: string | undefined;
  const last = parts.at(-1);
  if (last === 'mm' && parts.length >= 3 && /^\d+$/.test(parts.at(-2) ?? '')) {
    typedSize = parts.at(-2);
    parts = parts.slice(0, -2);
  } else if (parts.length > 1 && /^\d{2}$/.test(last ?? '')) {
    typedSize = last;
    parts = parts.slice(0, -1);
  }
  if (typedSize && filters.size && typedSize !== filters.size) return [];
  const found: { suggestion: ModelSuggestion; rank: number; priority: number }[] = [];
  for (const { model, fields } of index(models)) {
    if ((position ?? filters.position) && model.position !== (position ?? filters.position)) continue;
    if ((type ?? filters.type) && model.type !== (type ?? filters.type)) continue;
    if (filters.manufacturer && normalized(filters.manufacturer) !== normalized(model.manufacturer)) continue;
    const hits = fields
      .flatMap((field) => {
        const found = hit(field, parts);
        return found ? [found] : [];
      })
      .sort((a, b) => a.rank - b.rank || a.field.priority - b.field.priority || a.start - b.start);
    const best = hits[0];
    if (!best) continue;
    const resolveQuery = [position, type, model.displayName, typedSize].filter(Boolean).join(' ');
    const [match] = matchFinder([model], resolveQuery, filters);
    if (!match || !match.named || match.conflict || match.missingSize) continue;
    found.push({
      suggestion: { model, matchText: best.field.text, start: best.start, end: best.end, match, resolveQuery },
      rank: best.rank,
      priority: best.field.priority,
    });
  }
  return found
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.suggestion.model.displayName.localeCompare(b.suggestion.model.displayName, 'en') ||
        a.suggestion.model.position.localeCompare(b.suggestion.model.position, 'en') ||
        a.suggestion.model.id.localeCompare(b.suggestion.model.id, 'en'),
    )
    .slice(0, 6)
    .map((x) => x.suggestion);
}
