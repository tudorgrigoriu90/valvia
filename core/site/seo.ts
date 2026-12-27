/**
 * Search snippets (CH-96, decision PO-10): page descriptions built from the content, so search engines and AI
 * assistants see what a page covers, which documents it cites and whether it is clinically reviewed.
 */
export interface SourceRef {
  issuers: readonly string[];
  year: number;
}

const MAX_SOURCES = 3;
const MAX_ITEMS = 5;
const VERIFY = 'Verify every value against the original guideline.';

const joinList = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items.at(-1) ?? ''}`;

/** "ESC/EACTS 2025 and ASE/EACVI 2017": the cited documents, newest first, at most three named. */
export function sourceLabel(sources: readonly SourceRef[]): string {
  const names = [
    ...new Map(
      [...sources].sort((a, b) => b.year - a.year).map((s) => [`${s.issuers.join('/')} ${String(s.year)}`, s]),
    ).keys(),
  ];
  if (names.length === 0) return 'ESC/EACVI and ASE documents';
  if (names.length <= MAX_SOURCES) return joinList(names);
  return `${names.slice(0, MAX_SOURCES).join(', ')} and ${String(names.length - MAX_SOURCES)} more`;
}

const subject = (title: string, context: readonly string[]): string =>
  context.length === 0 ? title : `${title} (${context.join(' › ')})`;

const items = (list: readonly string[]): string =>
  list.length > MAX_ITEMS ? `${list.slice(0, MAX_ITEMS).join(', ')} and more` : joinList(list);

const review = (reviewed: boolean): string =>
  reviewed ? VERIFY : `Not yet clinically reviewed: ${VERIFY.toLowerCase()}`;

export interface TopicDescriptionInput {
  title: string;
  /** Titles of the ancestors, root first. */
  context: readonly string[];
  sources: readonly SourceRef[];
  /** Titles of the visible subtopics (category pages). */
  children: readonly string[];
  reviewed: boolean;
}

export function topicDescription(input: TopicDescriptionInput): string {
  const values = `reference and cut-off values from ${sourceLabel(input.sources)}, each with its source.`;
  const lead =
    input.children.length > 0
      ? `${subject(input.title, input.context)}: ${items(input.children)}. Echocardiography ${values}`
      : `${subject(input.title, input.context)}: echocardiography ${values}`;
  return `${lead} ${review(input.reviewed)}`;
}

export interface CatalogueDescriptionInput {
  title: string;
  context: readonly string[];
  /** Sizes on a model page; the listed groups, manufacturers or models otherwise. */
  items: readonly string[];
  model: boolean;
  supplemental?: boolean;
  sources: readonly SourceRef[];
  reviewed: boolean;
}

export function catalogueDescription(input: CatalogueDescriptionInput): string {
  const from = sourceLabel(input.sources);
  if (input.supplemental === true) {
    return `${subject(input.title, input.context)}: prosthetic valve Doppler study observations from ${from}. ${input.reviewed ? 'Supplemental observations SME reviewed' : 'Supplemental evidence not yet clinically reviewed'}; not normal reference limits. Verify the original sources.`;
  }
  const lead = input.model
    ? `${subject(input.title, input.context)}: normal prosthetic valve Doppler values by size (${items(input.items)}) from ${from}.`
    : `${subject(input.title, input.context)}: ${items(input.items)}. Normal prosthetic valve Doppler values by model and size from ${from}.`;
  return `${lead} ${review(input.reviewed)}`;
}

/** Search-facing titles are separate from the visible clinical heading and catalogue identity. */
export const HOME_SEARCH_TITLE = 'Valvia | Free Echocardiography Reference & Measurement Atlas';
export const HOME_SEARCH_HEADING = 'Valvia echocardiography reference and measurement atlas';
export const HOME_SEARCH_DESCRIPTION =
  'Look up echo reference values, find prosthetic valve data by model and size, and explore illustrated measurement guides. Free, with links to sources.';

export function topicSearchTitle(id: string): string | undefined {
  switch (id) {
    case 'diastolic-special-populations':
      return 'Diastolic function in special populations · Valvia';
    case 'special-populations':
      return 'Echo in special populations and athletes · Valvia';
    default:
      return undefined;
  }
}

/** Only disambiguate models whose displayed names recur across different valve positions. */
export function catalogueSearchTitle(name: string, position: string, positions: readonly string[]): string | undefined {
  return positions.some((other) => other !== position)
    ? `${name} (${position}) | Doppler data by size · Valvia`
    : undefined;
}
