export const LESIONS = [
  ['AS', 'Aortic stenosis', 'A', 'stenosis'],
  ['AR', 'Aortic regurgitation', 'A', 'regurgitation'],
  ['MS', 'Mitral stenosis', 'M', 'stenosis'],
  ['MR', 'Mitral regurgitation', 'M', 'regurgitation'],
  ['TS', 'Tricuspid stenosis', 'T', 'stenosis'],
  ['TR', 'Tricuspid regurgitation', 'T', 'regurgitation'],
  ['PS', 'Pulmonary stenosis', 'P', 'stenosis'],
  ['PR', 'Pulmonary regurgitation', 'P', 'regurgitation'],
] as const;
export type Lesion = (typeof LESIONS)[number][0];
export const lesion = (value: string | null | undefined) => LESIONS.find((row) => row[0] === value)?.[0];
export const lesionName = (id: Lesion) => LESIONS.find((row) => row[0] === id)?.[1] ?? id;
export interface Pair {
  target?: Lesion;
  coexisting?: Lesion;
  error?: string;
}
export function parsePair(params: URLSearchParams): Pair {
  const target = params.getAll('target'),
    coexisting = params.getAll('coexisting');
  const t = lesion(target[0]),
    c = lesion(coexisting[0]);
  if (
    target.length > 1 ||
    coexisting.length > 1 ||
    (target.length && !t) ||
    (coexisting.length && !c) ||
    (c && !t) ||
    (t !== undefined && t === c)
  )
    return { error: 'Choose two different valid valve lesions. No interaction has been selected.' };
  return { ...(t ? { target: t } : {}), ...(c ? { coexisting: c } : {}) };
}
export function pairKey(t: Lesion, c: Lesion): string {
  return t + '/' + c;
}
export function selectTarget(pair: Pair, target: Lesion | undefined): Pair {
  if (!target) return {};
  return { target, ...(pair.coexisting && pair.coexisting !== target ? { coexisting: pair.coexisting } : {}) };
}
export function selectCoexisting(pair: Pair, c: Lesion | undefined): Pair {
  return pair.target ? { target: pair.target, ...(c && c !== pair.target ? { coexisting: c } : {}) } : {};
}
export function reversePair(pair: Pair): Pair {
  return pair.target && pair.coexisting ? { target: pair.coexisting, coexisting: pair.target } : pair;
}
export const orderedPairs = () =>
  LESIONS.flatMap(([t]) => LESIONS.flatMap(([c]) => (t === c ? [] : [{ target: t, coexisting: c }])));
export const EFFECTS = [
  'potential-underestimation',
  'potential-overestimation',
  'no-significant-effect',
  'variable-or-context-dependent',
  'unreliable-measurement',
  'insufficient-evidence',
] as const;
export type Effect = (typeof EFFECTS)[number];
export const SOURCE_TYPES = [
  'Guideline',
  'Consensus',
  'Original research',
  'Systematic review/meta-analysis',
  'Expert review',
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];
export interface Citation {
  sourceId: string;
  locator: string;
}
export interface Claim {
  text: string;
  citations: [Citation, ...Citation[]];
}
export interface Interaction {
  schemaVersion: 1;
  target: Lesion;
  coexisting: Lesion;
  applicability: Claim[];
  impact: Claim;
  mechanism: Claim;
  parameters: { parameterId: string; effect: Effect; effectEvidence: Claim; mechanism: Claim; reliability: Claim }[];
  misleadingFindings: Claim[];
  alternatives: Claim[];
  limitations: Claim[];
  conflictingEvidence: Claim[];
  review: {
    status: 'draft' | 'pending' | 'approved';
    reviewerId?: string;
    reviewedAt?: string;
    contentDigest?: string;
  };
}
export interface InteractionSource {
  id: string;
  title: string;
  authors: string;
  year: number;
  edition?: string;
  url?: string;
  doi?: string;
  type: SourceType;
}
export interface PublicPayload {
  records: Interaction[];
  sources: InteractionSource[];
  parameters: Record<string, string>;
}
export function resolvePair(records: readonly Interaction[], pair: Pair): Interaction | undefined {
  return pair.target && pair.coexisting && pair.target !== pair.coexisting
    ? records.find((r) => r.target === pair.target && r.coexisting === pair.coexisting)
    : undefined;
}
