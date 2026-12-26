import { compareText } from '../../core/compare-text';
/** Dry-run proposal only (PO-12 remains open). Never used by site rendering or deployment. */
import { createHash } from 'node:crypto';
import type { ContentBundle } from '../../core/content/types';
import { blockCitations } from '../../core/values/citations';
import { stableKey } from '../../core/values/topic-rules';

export interface ApprovalEvidence {
  key: string;
  digest: string;
  reviewer: string;
  date: string;
  evidence: string;
}

const digestOf = (value: unknown): string => createHash('sha256').update(stableKey(value)).digest('hex');

export function inventory(bundle: ContentBundle, revision: string, approvals: readonly ApprovalEvidence[] = []) {
  const dependency = (kind: 'source' | 'parameter' | 'topic', id: string) => {
    const value =
      kind === 'source'
        ? bundle.sources.get(id)
        : kind === 'parameter'
          ? bundle.parameters.get(id)
          : bundle.topics.get(id);
    return { kind, id, digest: value === undefined ? null : digestOf(value) };
  };
  const dependencies = (sourceIds: string[], parameterIds: string[], linkedIds: string[] = []) => [
    ...[...new Set(sourceIds)].sort(compareText).map((id) => dependency('source', id)),
    ...[...new Set(parameterIds)].sort(compareText).map((id) => dependency('parameter', id)),
    ...[...new Set(linkedIds)].sort(compareText).map((id) => dependency('topic', id)),
  ];
  const rows = [
    ...[...bundle.topics.values()]
      .filter((topic) => (topic.blocks?.length ?? 0) > 0)
      .map((topic) => ({
        key: `topic:${topic.id}`,
        content: topic,
        draft: topic.status !== 'published',
        dependencies: dependencies(
          (topic.blocks ?? []).flatMap(blockCitations).map((entry) => entry.source),
          (topic.blocks ?? []).flatMap((block) =>
            'values' in block
              ? block.values.map((value) => value.parameter)
              : 'criteria' in block
                ? block.criteria.flatMap((criterion) => (criterion.values ?? []).map((value) => value.parameter))
                : [],
          ),
          topic.seeAlso,
        ),
      })),
    ...[...bundle.prosthetics.values()].map((model) => ({
      key: `model:${model.id}`,
      content: model,
      draft: false,
      dependencies: dependencies(
        model.sizes.flatMap((size) => size.values.map((value) => value.citation.source)),
        model.sizes.flatMap((size) => size.values.map((value) => value.parameter)),
      ),
    })),
  ];
  return rows
    .sort((a, b) => a.key.localeCompare(b.key))
    .map((row) => {
      const digest = digestOf({ content: row.content, dependencies: row.dependencies });
      const approval = approvals.find((entry) => entry.key === row.key);
      const reason = row.draft
        ? 'Topic is not published'
        : row.dependencies.some((entry) => entry.digest === null)
          ? 'Missing dependency'
          : !approval?.reviewer.trim() || !approval.evidence.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(approval.date)
            ? 'No explicit approval evidence'
            : approval.digest !== digest
              ? 'Content or dependency changed since approval'
              : null;
      return {
        key: row.key,
        revision,
        digest,
        dependencies: row.dependencies,
        approval: approval ?? null,
        eligible: reason === null,
        reason,
      };
    });
}
