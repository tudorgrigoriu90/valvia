import { compareText } from '../compare-text';
/** Versioned pair contract. No patient inputs, severity corrections or reciprocal inference. */
import { createHash } from 'node:crypto';
import { stableKey } from '../values/topic-rules';
import { catalogueKey } from './catalogue';
import { lesion, type Lesion, type Effect } from './model';
export type LocatorKind = 'diagnostic-table' | 'recommendation-table' | 'section' | 'figure' | 'study' | 'textbook';
export type EvidenceRole = 'guideline' | 'consensus' | 'cohort' | 'review' | 'textbook' | 'derived';
export interface EditionSource {
  id: string;
  edition: string;
  year: number;
  role: EvidenceRole;
  title: string;
  url?: string;
  locators: readonly { id: string; kind: LocatorKind; label: string }[];
  review: 'draft' | 'reviewed' | 'retired';
  reuse: 'held' | 'public-link';
}
export interface CitationV2 {
  source: string;
  edition: string;
  locator: string;
  kind: LocatorKind;
}
export interface ClaimV2 {
  text: string;
  kind: 'physiology' | 'measurement' | 'diagnostic' | 'recommendation' | 'safety';
  citations: readonly CitationV2[];
  recommendationClass?: string;
}
interface Signoff {
  digest: string;
  reviewer: string;
  date: string;
}
export interface DirectionV2 {
  modifier: Lesion;
  target: Lesion;
  conditions: readonly ClaimV2[];
  effect: Effect;
  methodNotes: readonly {
    method: string;
    suitability: 'unsuitable' | 'caution' | 'burden' | 'context';
    inference: string;
    claim: ClaimV2;
  }[];
  claims: readonly ClaimV2[];
  review?: Signoff;
}
export interface PairV2 {
  schemaVersion: 2;
  id: string;
  pair: readonly [Lesion, Lesion];
  scope: 'adult-native-stable';
  directions: readonly [DirectionV2, DirectionV2];
  shared: readonly ClaimV2[];
  comparison: {
    origin: string;
    paths: readonly { id: 'A' | 'B'; step: string; result: string }[];
    interpretation: ClaimV2;
    limitations: ClaimV2;
  };
  status: 'draft' | 'reviewed' | 'published' | 'retired';
  publication?: Signoff;
}
const canonicalIds: Readonly<Record<string, string>> = {
  VI01: 'AS+MR',
  VI02: 'AS+MS',
  VI03: 'AR+MR',
  VI04: 'AR+MS',
  VI05: 'AS+TR',
  VI06: 'MS+TR',
  VI07: 'MR+TR',
  VI08: 'AR+TR',
  VI09: 'AS+AR',
  VI10: 'MS+MR',
  VI11: 'TS+TR',
  VI12: 'PS+PR',
  VI13: 'TR+PS',
  VI14: 'TR+PR',
  VI15: 'AS+TS',
  VI16: 'AR+TS',
  VI17: 'MS+TS',
  VI18: 'MR+TS',
  VI19: 'AS+PS',
  VI20: 'AR+PS',
  VI21: 'MS+PS',
  VI22: 'MR+PS',
  VI23: 'AS+PR',
  VI24: 'AR+PR',
  VI25: 'MS+PR',
  VI26: 'MR+PR',
  VI27: 'TS+PS',
  VI28: 'TS+PR',
};
const nonempty = (x: string) => x.trim().length > 0;
const key = (id: string, edition: string) => id + '\0' + edition;
export function indexEditions(sources: readonly EditionSource[]): Map<string, EditionSource> {
  const result = new Map<string, EditionSource>();
  for (const source of sources) {
    if (
      !nonempty(source.id) ||
      !nonempty(source.edition) ||
      !nonempty(source.title) ||
      source.year < 1900 ||
      !Number.isInteger(source.year) ||
      !['guideline', 'consensus', 'cohort', 'review', 'textbook', 'derived'].includes(source.role) ||
      !['draft', 'reviewed', 'retired'].includes(source.review) ||
      !['held', 'public-link'].includes(source.reuse) ||
      result.has(key(source.id, source.edition))
    )
      throw new Error('Invalid source edition');
    const ids = new Set<string>();
    for (const locator of source.locators) {
      if (
        !nonempty(locator.id) ||
        !nonempty(locator.label) ||
        !['diagnostic-table', 'recommendation-table', 'section', 'figure', 'study', 'textbook'].includes(
          locator.kind,
        ) ||
        ids.has(locator.id)
      )
        throw new Error('Invalid source locator ' + source.id);
      ids.add(locator.id);
    }
    if (source.url) {
      const url = new URL(source.url);
      if (
        url.protocol !== 'https:' ||
        url.password ||
        url.username ||
        ['drive.google.com', 'docs.google.com', 'chatgpt.com'].includes(url.hostname)
      )
        throw new Error('Private or unsafe source URL');
    }
    result.set(key(source.id, source.edition), source);
  }
  return result;
}
function claimsOf(d: DirectionV2) {
  return [...d.conditions, ...d.claims, ...d.methodNotes.map((n) => n.claim)];
}
function allClaims(pair: PairV2) {
  return [
    ...pair.shared,
    pair.comparison.interpretation,
    pair.comparison.limitations,
    ...pair.directions.flatMap(claimsOf),
  ];
}
function validateClaim(claim: ClaimV2, sources: ReadonlyMap<string, EditionSource>) {
  if (!nonempty(claim.text) || claim.citations.length === 0) throw new Error('Missing claim or citation');
  for (const c of claim.citations) {
    const source = sources.get(key(c.source, c.edition));
    const locator = source?.locators.find((l) => l.id === c.locator);
    if (!source || source.review === 'retired' || locator?.kind !== c.kind)
      throw new Error('Missing or mismatched source locator');
    if (
      claim.kind === 'recommendation' &&
      (source.role !== 'guideline' || !['recommendation-table', 'section'].includes(locator.kind))
    )
      throw new Error('Recommendation must cite governing guideline recommendation locator');
  }
  if (claim.recommendationClass && (claim.kind !== 'recommendation' || !nonempty(claim.recommendationClass)))
    throw new Error('Class not permitted for non-recommendation');
}
function sourceDependencies(claims: readonly ClaimV2[], sources: ReadonlyMap<string, EditionSource>) {
  return [...new Set(claims.flatMap((c) => c.citations.map((ref) => key(ref.source, ref.edition))))]
    .sort(compareText)
    .map((k) => sources.get(k));
}
const hash = (v: unknown) => createHash('sha256').update(stableKey(v)).digest('hex');
export function directionDigest(pair: PairV2, direction: DirectionV2, sources: ReadonlyMap<string, EditionSource>) {
  const content = {
    modifier: direction.modifier,
    target: direction.target,
    conditions: direction.conditions,
    effect: direction.effect,
    methodNotes: direction.methodNotes,
    claims: direction.claims,
  };
  return hash({
    pair: pair.pair,
    id: pair.id,
    scope: pair.scope,
    shared: pair.shared,
    comparison: pair.comparison,
    direction: content,
    sources: sourceDependencies(
      [...pair.shared, pair.comparison.interpretation, pair.comparison.limitations, ...claimsOf(direction)],
      sources,
    ),
  });
}
export function pairDigest(pair: PairV2, sources: ReadonlyMap<string, EditionSource>) {
  return hash({ id: pair.id, directions: pair.directions.map((d) => directionDigest(pair, d, sources)) });
}
export function validatePairV2(
  pair: PairV2,
  sources: ReadonlyMap<string, EditionSource>,
  methods: ReadonlySet<string>,
) {
  if (
    (pair as { schemaVersion: unknown }).schemaVersion !== 2 ||
    canonicalIds[pair.id] !== pair.pair.join('+') ||
    !catalogueKey(...pair.pair) ||
    catalogueKey(...pair.pair) !== pair.pair.join('+') ||
    (pair as { scope: unknown }).scope !== 'adult-native-stable'
  )
    throw new Error('Invalid canonical pair');
  const [a, b] = pair.directions;
  if (
    !lesion(a.modifier) ||
    !lesion(a.target) ||
    a.modifier === a.target ||
    a.modifier !== b.target ||
    a.target !== b.modifier ||
    catalogueKey(a.modifier, a.target) !== catalogueKey(...pair.pair)
  )
    throw new Error('Missing independently authored direction');
  if (
    !nonempty(pair.comparison.origin) ||
    pair.comparison.paths.length !== 2 ||
    pair.comparison.paths[0]?.id !== 'A' ||
    pair.comparison.paths[1]?.id !== 'B' ||
    pair.comparison.paths.some((p) => !nonempty(p.step) || !nonempty(p.result))
  )
    throw new Error('Invalid fixed comparison');
  for (const d of pair.directions) {
    if (!d.conditions.length || !d.claims.length) throw new Error('Missing directional conditions or claims');
    for (const m of d.methodNotes)
      if (!methods.has(m.method) || !nonempty(m.inference)) throw new Error('Unknown or incomplete method note');
  }
  allClaims(pair).forEach((c) => {
    validateClaim(c, sources);
  });
}
function signed(signoff: Signoff | undefined, digest: string) {
  return (
    !!signoff && nonempty(signoff.reviewer) && /^\d{4}-\d{2}-\d{2}$/.test(signoff.date) && signoff.digest === digest
  );
}
/** Caller must independently authorize a clinical release; publication records are deliberately separate. */
export function eligiblePairV2(
  pair: PairV2,
  sources: ReadonlyMap<string, EditionSource>,
  methods: ReadonlySet<string>,
): boolean {
  validatePairV2(pair, sources, methods);
  if (
    pair.status !== 'published' ||
    pair.publication?.reviewer !== 'ovidiu40k' ||
    !signed(pair.publication, pairDigest(pair, sources))
  )
    return false;
  if (sourceDependencies(allClaims(pair), sources).some((s) => s?.review !== 'reviewed' || s.reuse !== 'public-link'))
    return false;
  return pair.directions.every((d) => signed(d.review, directionDigest(pair, d, sources)));
}
