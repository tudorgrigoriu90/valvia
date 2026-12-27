import { createHash } from 'node:crypto';
import type { SourceDocument } from '../../schema/generated/source';
import type { TopicNode } from '../../schema/generated/topic';
import approvals from './reference-review.json' with { type: 'json' };
import type { ContentKind } from './schemas';

/**
 * The SME approved the displayed reference records on 27 December 2026.
 * Bind those decisions to the exact YAML (including printed numeric precision).
 * Normalise checkout line endings only. Never refresh the list on build.
 * Changes can return to draft until a new explicit review of the affected files.
 */
function matches(records: Readonly<Record<string, string>>, id: string, text: string) {
  return records[id] === createHash('sha256').update(text.replaceAll('\r\n', '\n')).digest('hex');
}

/** Call only after the record passes its schema. Return the field needing a fresh decision. */
export function unmatchedReview(kind: ContentKind, data: unknown, text: string) {
  if (kind === 'source') {
    const source = data as SourceDocument;
    if (source.reviewStatus === 'reviewed' && !matches(approvals.sources, source.id, text)) return 'reviewStatus';
  }
  if (kind === 'topic') {
    const topic = data as TopicNode;
    if (topic.status !== 'published') return undefined;
    // Include PFO and protect against previously approved leaves losing their last reference block.
    const covered =
      Object.hasOwn(approvals.topics, topic.id) ||
      topic.blocks?.some((block) => block.type === 'reference-note' || block.type === 'reference-table');
    if (covered && (topic.lastReviewed !== approvals.reviewedOn || !matches(approvals.topics, topic.id, text)))
      return 'status';
  }
  return undefined;
}
