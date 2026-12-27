import { compareText } from '../compare-text';
import type { QueueItem } from './review-queue';
export interface ReviewNote {
  id: string;
  digest: string;
  disposition: 'held' | 'changes-requested';
  comment: string;
  coordinateNotes: string;
}
export interface ReviewExport {
  schemaVersion: 1;
  reviewer: string;
  date: string;
  signoff: 'review-notes-only';
  decisions: ReviewNote[];
}
function object(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
function exactKeys(v: Record<string, unknown>, keys: string[]) {
  return Object.keys(v).sort(compareText).join(',') === keys.sort(compareText).join(',');
}
function dateValid(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
/** Validate exported comments against exact current queue. It never mutates review or publication state. */
export function validateReviewExport(
  input: unknown,
  queue: readonly Pick<QueueItem, 'id' | 'digest' | 'frame'>[],
): ReviewExport {
  if (
    !object(input) ||
    !exactKeys(input, ['schemaVersion', 'reviewer', 'date', 'signoff', 'decisions']) ||
    input.schemaVersion !== 1 ||
    input.signoff !== 'review-notes-only' ||
    typeof input.reviewer !== 'string' ||
    !input.reviewer.trim() ||
    input.reviewer.length > 120 ||
    !dateValid(input.date) ||
    !Array.isArray(input.decisions) ||
    input.decisions.length === 0
  )
    throw new Error('Invalid review export or missing explicit sign-off');
  const index = new Map(queue.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const decisions: ReviewNote[] = [];
  for (const row of input.decisions as unknown[]) {
    if (
      !object(row) ||
      !exactKeys(row, ['id', 'digest', 'disposition', 'comment', 'coordinateNotes']) ||
      typeof row.id !== 'string' ||
      typeof row.digest !== 'string' ||
      (row.disposition !== 'held' && row.disposition !== 'changes-requested') ||
      typeof row.comment !== 'string' ||
      row.comment.length > 4000 ||
      typeof row.coordinateNotes !== 'string' ||
      row.coordinateNotes.length > 2000
    )
      throw new Error('Invalid review decision');
    const item = index.get(row.id);
    if (!item || seen.has(row.id) || item.digest !== row.digest)
      throw new Error('Unknown, duplicated or stale review record ' + row.id);
    if (row.coordinateNotes && !item.frame) throw new Error('Coordinate notes require exact frame ' + row.id);
    if (row.disposition === 'changes-requested' && !row.comment.trim() && !row.coordinateNotes.trim())
      throw new Error('Describe the requested change ' + row.id);
    seen.add(row.id);
    decisions.push({
      id: row.id,
      digest: row.digest,
      disposition: row.disposition,
      comment: row.comment,
      coordinateNotes: row.coordinateNotes,
    });
  }
  return { schemaVersion: 1, reviewer: input.reviewer, date: input.date, signoff: 'review-notes-only', decisions };
}
