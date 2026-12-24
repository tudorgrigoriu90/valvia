/** Pure helpers for the search UI (TS-04.4.2). */
export interface PagefindData {
  url: string;
  excerpt?: string;
  meta: {
    title?: string;
    context?: string;
    sources?: string;
    sizes?: string;
    parameterLinks?: string;
    ageLinks?: string;
    variantLinks?: string;
  };
  sub_results?: { title?: string; url: string }[];
}

export interface ResultItem {
  title: string;
  context: string;
  /** Society and year of the cited documents (audit 12), e.g. 'ASE diastolic function & HFpEF 2025'. */
  sources: string;
  url: string;
  /** Requested prosthesis size (audit 20): '26 mm row', a 'No … row' notice, or '' when none was asked for. */
  size: string;
  section?: { url: string; title: string; age?: string };
  variants?: { url: string; title: string; age: string }[];
  age?: string;
  algorithm?: boolean;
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

/** Match punctuation variants without changing the displayed approved label. */
const normal = (text: string): string =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(' ');
// An exact parameter alias must not erase a meaningful symbol (e.g. ΔEROA versus EROA).
const normalParameter = (text: string): string =>
  text.normalize('NFKC').toLowerCase().replace(/[′’]/g, "'").replace(/\s+/g, ' ').trim();

function exactParameterLink(data: PagefindData, query: string): ResultItem['section'] {
  if (data.meta.parameterLinks === undefined || query.trim() === '') return undefined;
  try {
    const links = JSON.parse(data.meta.parameterLinks) as { id: string; label: string; terms: string[] }[];
    const matches = links.filter((link) => link.terms.some((term) => normalParameter(term) === normalParameter(query)));
    const link = matches.length === 1 ? matches[0] : undefined;
    if (link !== undefined && /^p-[a-z0-9-]+$/.test(link.id)) {
      return { title: link.label, url: `${data.url}#${link.id}` };
    }
  } catch {
    // Metadata is an optional presentation enhancement; the canonical topic link remains available.
  }
  return undefined;
}

function exactHeadingLink(data: PagefindData, query: string): ResultItem['section'] {
  const q = normal(query);
  if (q.length < 3) return undefined;
  const own = new URL(data.url, 'https://valvia.invalid');
  for (const result of data.sub_results ?? []) {
    if (result.title === undefined) continue;
    const title = normal(result.title);
    if (title !== q && (!q.includes(' ') || !` ${title} `.includes(` ${q} `))) continue;
    const target = new URL(result.url, 'https://valvia.invalid');
    if (target.origin !== own.origin || target.pathname !== own.pathname || !/^#[a-z0-9-]+-heading$/.test(target.hash))
      continue;
    // The section owns this canonical anchor and the population/society gate (rather than the heading alone).
    return { title: result.title, url: `${data.url}${target.hash.slice(0, -'-heading'.length)}` };
  }
  return undefined;
}

function paediatricMeasurementLink(data: PagefindData, query: string): ResultItem['section'] {
  const path = new URL(data.url, 'https://valvia.invalid').pathname;
  if (!path.endsWith('/paediatric-echocardiography/lv-dimensions-and-z-scores/')) return undefined;
  if (
    !/^(?:(?:child|children|paediatric|pediatric) )?(?:lvedd|lvidd|lv end diastolic diameter|lv internal diameter diastole)$/.test(
      normal(query),
    )
  )
    return undefined;
  return { title: 'Children · LV dimensions and z-scores', url: data.url + '#lvedd-method' };
}

const sectionLink = (d: PagefindData, query: string): ResultItem['section'] =>
  paediatricMeasurementLink(d, query) ?? exactParameterLink(d, query) ?? exactHeadingLink(d, query);

function scopedLinks(d: PagefindData, query: string): NonNullable<ResultItem['variants']> {
  try {
    const links = JSON.parse(d.meta.variantLinks ?? '[]') as {
      id: string;
      group: string;
      age: string;
      label: string;
      terms: string[];
    }[];
    const seen = new Set<string>();
    return links.flatMap((link) => {
      if (
        !/^[a-z0-9-]+$/.test(link.id) ||
        !/^[a-z0-9-]+$/.test(link.group) ||
        !['adult', 'paediatric'].includes(link.age) ||
        !link.terms.some((term) => normalParameter(term) === normalParameter(query))
      )
        return [];
      // One exact occurrence per parameter, group and age; duplicate settings remain visible within the same section.
      const key = link.group + ':' + link.age;
      if (seen.has(key)) return [];
      seen.add(key);
      return [
        {
          url: d.url + '?section=' + link.group + '&age=' + link.age + '#' + link.id,
          title: link.label,
          age: link.age,
        },
      ];
    });
  } catch {
    return [];
  }
}
export const toResultItems = (data: readonly PagefindData[], query = ''): ResultItem[] =>
  data
    .filter((d) => matchesExcerpt(query, d.excerpt) || sectionLink(d, query) !== undefined)
    .map((d) => {
      const section = sectionLink(d, query);
      let ages: Record<string, string> = {};
      try {
        ages = JSON.parse(d.meta.ageLinks ?? '{}') as Record<string, string>;
      } catch {
        /* optional metadata */
      }
      const sectionAge = section ? ages[section.url.split('#')[1] ?? ''] : undefined;
      const age = ages[''];
      const variants = scopedLinks(d, query);

      return {
        title: d.meta.title ?? d.url,
        context: d.meta.context ?? '',
        sources: d.meta.sources ?? '',
        ...sized(d, query),
        ...(paediatricMeasurementLink(d, query) ? { url: d.url + '#lvedd-method' } : {}),
        ...(age === undefined ? {} : { age }),
        ...(variants.length ? { variants } : {}),
        ...(section === undefined
          ? {}
          : { section: { ...section, ...(sectionAge === undefined ? {} : { age: sectionAge }) } }),
      };
    });

/** Within each candidate batch, prefer a precise topic/section/parameter label over a passing mention. */
export function rankItems(items: ResultItem[], query: string): ResultItem[] {
  const q = normal(query);
  const rank = (item: ResultItem): number => {
    if (q === '') return 0;
    const title = normal(item.title);
    if (title === q) return 4;
    if (` ${title} `.includes(` ${q} `)) return 3;
    if (item.section !== undefined) return 2;
    return 0;
  };
  return items.sort((a, b) => rank(b) - rank(a));
}

export const isModelResult = (item: ResultItem): boolean =>
  /\/prosthetic-valve-reference-values\/(?:aortic|mitral|tricuspid|pulmonary)\/[^/#]+\/[^/#]+\/[^/#]+\//.test(item.url);

export const resultCountLabel = (count: number): string =>
  count === 0 ? 'No results' : `${String(count)} ${count === 1 ? 'result' : 'results'}`;

export function populationNote(scope: string | undefined): string {
  if (scope === 'adult') return 'Adults only';
  if (scope === 'paediatric') return 'Paediatric only';
  if (scope === 'both') return 'Adults and children';
  return scope === 'unknown' ? 'Population unconfirmed · verify at destination' : '';
}
