/** Pure helpers for the search UI (TS-04.4.2). */
export interface PagefindData {
  url: string;
  excerpt?: string;
  meta: { title?: string; context?: string; sources?: string; sizes?: string };
}

export interface ResultItem {
  title: string;
  context: string;
  /** Society and year of the cited documents (audit 12), e.g. 'ASE diastolic function & HFpEF 2025'. */
  sources: string;
  url: string;
  /** Requested prosthesis size (audit 20): '26 mm row', a 'No … row' notice, or '' when none was asked for. */
  size: string;
}

const words = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/(\d)mm\b/g, '$1 mm')
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== '' && word !== 'mm');

/** Pagefind's prefix fallback can match a lone Q or p. in a completely unrelated long query.
 * Keep matches whose highlighted token meaningfully agrees with the query; retain abbreviation,
 * stem/prefix and model-name matches without claiming a non-match is a clinical result. */
export function matchesExcerpt(query: string, excerpt: string | undefined): boolean {
  if (excerpt === undefined || query.trim() === '') return true;
  const queryWords = words(query);
  const alphabetic = queryWords.filter((word) => /[a-z]/.test(word));
  const terms = alphabetic.length > 0 ? alphabetic : queryWords;
  const marks = [...excerpt.matchAll(/<mark>(.*?)<\/mark>/gi)].flatMap((match) => words(match[1] ?? ''));
  return terms.some((term) =>
    marks.some(
      (mark) =>
        mark.startsWith(term) || (term.startsWith(mark) && mark.length >= Math.max(1, Math.ceil(term.length * 0.6))),
    ),
  );
}

/**
 * The size asked for in a model search (audit 20): exactly one number of at least two digits that is not part of the
 * model name, with every other word naming the model. Catalogue sizes run 18–35 mm, so a generation ('SAPIEN 3') is
 * never read as a size.
 */
export function requestedSize(query: string, title: string): string | undefined {
  const model = new Set(words(title));
  const rest = words(query).filter((word) => !model.has(word));
  const named = words(query).some((word) => model.has(word));
  const [size, ...extra] = rest;
  return named && size !== undefined && extra.length === 0 && /^\d{2,}$/.test(size) ? size : undefined;
}

/** The query without a trailing size ('SAPIEN 3 21 mm' → 'SAPIEN 3'), searched too so a missing size still finds the model. */
export function withoutSize(query: string): string | undefined {
  const match = /^(.*\S)\s+\d{2,}\s*(?:mm)?$/i.exec(query.trim());
  return match?.[1];
}

function sized(d: PagefindData, query: string): { url: string; size: string } {
  const requested = d.meta.sizes === undefined ? undefined : requestedSize(query, d.meta.title ?? '');
  if (requested === undefined || d.meta.sizes === undefined) return { url: d.url, size: '' };
  const anchors = d.meta.sizes
    .split(';')
    .map((entry) => entry.split('='))
    .filter(([number]) => number === requested)
    .map(([, anchor]) => anchor ?? '');
  const [anchor] = anchors;
  if (anchor === undefined) return { url: d.url, size: `No ${requested} mm row in this table: all sizes shown` };
  if (anchors.length > 1) return { url: d.url, size: `${requested} mm: ${String(anchors.length)} rows` };
  return { url: `${d.url}#${anchor}`, size: `${requested} mm row` };
}

export const toResultItems = (data: readonly PagefindData[], query = ''): ResultItem[] =>
  data
    .filter((d) => matchesExcerpt(query, d.excerpt))
    .map((d) => ({
      title: d.meta.title ?? d.url,
      context: d.meta.context ?? '',
      sources: d.meta.sources ?? '',
      ...sized(d, query),
    }));

export const resultCountLabel = (count: number): string =>
  count === 0 ? 'No results' : `${String(count)} ${count === 1 ? 'result' : 'results'}`;
