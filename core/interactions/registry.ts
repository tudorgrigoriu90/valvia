import { compareText } from '../compare-text';
import { createHash } from 'node:crypto';
import {
  EFFECTS,
  SOURCE_TYPES,
  lesion,
  pairKey,
  type Interaction,
  type InteractionSource,
  type Claim,
  type PublicPayload,
} from './model';
const nonempty = (value: unknown): value is string => typeof value === 'string' && value.trim() !== '';
const validVersion = (value: unknown) => value === 1;
const identifier = (s: string) => /^[a-z0-9][a-z0-9-]*$/.test(s);
export function sourceLink(source: InteractionSource): string | undefined {
  if (source.url) {
    try {
      const u = new URL(source.url);
      if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
    } catch {
      /* invalid */
    }
  }
  if (source.doi && /^10\.\d{4,9}\/\S+$/.test(source.doi)) return 'https://doi.org/' + source.doi;
  return undefined;
}
function claims(record: Interaction): Claim[] {
  return [
    ...record.applicability,
    record.impact,
    record.mechanism,
    ...record.parameters.flatMap((p) => [p.effectEvidence, p.mechanism, p.reliability]),
    ...record.misleadingFindings,
    ...record.alternatives,
    ...record.limitations,
    ...record.conflictingEvidence,
  ];
}
export function interactionDigest(record: Interaction, sources: ReadonlyMap<string, InteractionSource>): string {
  const content = Object.fromEntries(Object.entries(record).filter(([key]) => key !== 'review'));
  const ids = [...new Set(claims(record).flatMap((c) => c.citations.map((cite) => cite.sourceId)))].sort(compareText);
  return createHash('sha256')
    .update(JSON.stringify([content, ids.map((id) => sources.get(id))]))
    .digest('hex');
}
/** Accepted future records must be independently approved and exact. No reciprocal derivation or computed effects. */
export function publicPayload(
  records: readonly Interaction[],
  sources: readonly InteractionSource[],
  parameters: ReadonlyMap<string, string>,
): PublicPayload {
  const sourceMap = new Map<string, InteractionSource>();
  for (const source of sources) {
    if (
      !identifier(source.id) ||
      sourceMap.has(source.id) ||
      !nonempty(source.title) ||
      !nonempty(source.authors) ||
      !Number.isInteger(source.year) ||
      source.year < 1900 ||
      !SOURCE_TYPES.includes(source.type) ||
      !sourceLink(source)
    )
      throw new Error('Invalid interaction source: ' + source.id);
    sourceMap.set(source.id, source);
  }
  const seen = new Set<string>(),
    approved: Interaction[] = [];
  for (const record of records) {
    if (
      !validVersion(record.schemaVersion) ||
      !lesion(record.target) ||
      !lesion(record.coexisting) ||
      record.target === record.coexisting
    )
      throw new Error('Invalid interaction pair');
    const key = pairKey(record.target, record.coexisting);
    if (seen.has(key)) throw new Error('Duplicate interaction ' + key);
    seen.add(key);
    if (!['draft', 'pending', 'approved'].includes(record.review.status) || !record.applicability.length)
      throw new Error('Invalid interaction review/applicability ' + key);
    if (record.parameters.some((p) => !parameters.has(p.parameterId) || !EFFECTS.includes(p.effect)))
      throw new Error('Unknown parameter or effect ' + key);
    for (const claim of claims(record)) {
      if (
        !nonempty(claim.text) ||
        !Array.isArray(claim.citations) ||
        claim.citations.length === 0 ||
        claim.citations.some((c) => !sourceMap.has(c.sourceId) || !nonempty(c.locator))
      )
        throw new Error('Uncited interaction assertion ' + key);
    }
    if (record.review.status === 'approved') {
      if (
        record.review.reviewerId !== 'ovidiu40k' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(record.review.reviewedAt ?? '') ||
        record.review.contentDigest !== interactionDigest(record, sourceMap)
      )
        throw new Error('Interaction approval digest mismatch ' + key);
      approved.push(record);
    }
  }
  const usedSources = new Set(approved.flatMap((r) => claims(r).flatMap((c) => c.citations.map((c) => c.sourceId))));
  const usedParameters = new Set(approved.flatMap((r) => r.parameters.map((p) => p.parameterId)));
  return {
    records: approved,
    sources: sources.filter((s) => usedSources.has(s.id)),
    parameters: Object.fromEntries([...usedParameters].map((id) => [id, parameters.get(id) ?? id])),
  };
}
