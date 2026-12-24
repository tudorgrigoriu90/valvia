import { createHash } from 'node:crypto';
import { stableKey } from '../values/topic-rules';
import type { DraftInteractionCard, InteractionDraft } from './manuscript';
export function draftDirectionDigest(draft: InteractionDraft, card: DraftInteractionCard, target: string): string {
  const direction = card.directions.find((d) => d.target === target);
  if (!direction) throw new Error('Unknown draft direction');
  // Bind exact source manuscript identity, shared assumptions, comparison and selected direction. No inference of reciprocity.
  return createHash('sha256')
    .update(
      stableKey({
        sourceDigest: draft.sourceDigest,
        shared: draft.sharedSections,
        cardId: card.id,
        key: card.key,
        comparison: card.comparison,
        details: card.details,
        extraDiagrams: card.extraDiagrams,
        direction,
      }),
    )
    .digest('hex');
}
export interface DraftReviewNote {
  card: string;
  target: string;
  digest: string;
  status: 'reviewed' | 'changes' | 'held';
  comment: string;
}
export interface DraftReviewExport {
  schemaVersion: 2;
  reviewer: string;
  date: string;
  signoff: 'clinical-review-not-publication';
  records: DraftReviewNote[];
  publication: false;
}
const obj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
export function validateDraftReviewExport(input: unknown, draft: InteractionDraft): DraftReviewExport {
  if (
    !obj(input) ||
    input.schemaVersion !== 2 ||
    input.publication !== false ||
    input.signoff !== 'clinical-review-not-publication' ||
    typeof input.reviewer !== 'string' ||
    !input.reviewer.trim() ||
    typeof input.date !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(input.date) ||
    !Array.isArray(input.records) ||
    input.records.length === 0
  )
    throw new Error('Missing explicit direction review sign-off');
  const seen = new Set<string>();
  const records: DraftReviewNote[] = [];
  for (const row of input.records as unknown[]) {
    if (
      !obj(row) ||
      typeof row.card !== 'string' ||
      typeof row.target !== 'string' ||
      typeof row.digest !== 'string' ||
      typeof row.comment !== 'string' ||
      row.comment.length > 4000 ||
      (row.status !== 'reviewed' && row.status !== 'changes' && row.status !== 'held')
    )
      throw new Error('Malformed direction decision');
    const card = draft.records.find((c) => c.id === row.card);
    const key = row.card + '\0' + row.target;
    if (!card || seen.has(key) || row.digest !== draftDirectionDigest(draft, card, row.target))
      throw new Error('Stale or duplicate draft direction decision');
    if (row.status === 'changes' && !row.comment.trim()) throw new Error('Describe requested changes');
    seen.add(key);
    records.push({ card: row.card, target: row.target, digest: row.digest, status: row.status, comment: row.comment });
  }
  return {
    schemaVersion: 2,
    reviewer: input.reviewer,
    date: input.date,
    signoff: 'clinical-review-not-publication',
    records,
    publication: false,
  };
}
