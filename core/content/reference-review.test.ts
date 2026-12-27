import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { SourceDocument } from '../../schema/generated/source';
import type { TopicNode } from '../../schema/generated/topic';
import { checkIntegrity } from './integrity';
import { validateContentFile } from './validate-file';

const topicFile = 'content/topics/achd-vsd-pda-avsd.yaml';
const sourceFile = 'content/sources/acc-aha-2025-achd.yaml';
const topicText = readFileSync(topicFile, 'utf8');
const sourceText = readFileSync(sourceFile, 'utf8');
const reviewError: unknown = expect.objectContaining({ severity: 'error', rule: 'reference-review' });

describe('MVP reference approval', () => {
  it('accepts only the reviewed files, allowing checkout line endings', () => {
    expect(validateContentFile('topic', topicFile, topicText.replaceAll('\n', '\r\n')).problems).toEqual([]);
    expect(validateContentFile('source', sourceFile, sourceText).problems).toEqual([]);
    const changed = topicText.replace('VSD, PDA and AVSD', 'Different topic heading');
    expect(validateContentFile('topic', topicFile, changed).problems).toContainEqual(reviewError);
    const undated = topicText.replace(/^lastReviewed: .*$/m, '');
    expect(validateContentFile('topic', topicFile, undated).problems).toContainEqual(reviewError);
    const newTopic = topicText.replace('id: achd-vsd-pda-avsd', 'id: new-topic');
    expect(validateContentFile('topic', 'new-topic.yaml', newTopic).problems).toContainEqual(reviewError);
    expect(
      validateContentFile('topic', topicFile, changed.replace('status: published', 'status: draft')).problems,
    ).toEqual([]);
  });

  it('protects the precise evidence and does not permit a draft source on a published page', () => {
    const amended = sourceText.replace('Source-specific reference only.', 'Revised limitations.');
    expect(validateContentFile('source', sourceFile, amended).problems).toContainEqual(reviewError);
    const draft = validateContentFile(
      'source',
      sourceFile,
      amended.replace('reviewStatus: reviewed', 'reviewStatus: draft'),
    );
    expect(draft.problems).toEqual([]);
    const source = draft.data as SourceDocument;
    const topic = validateContentFile('topic', topicFile, topicText).data as TopicNode;
    const check = (status: TopicNode['status']) =>
      checkIntegrity([{ ...topic, status }], new Map(), new Map([[source.id, source]])).some((problem) =>
        problem.message.includes('require reviewed reference evidence'),
      );
    expect(check('published')).toBe(true);
    expect(check('draft')).toBe(false);
  });

  it('continues to exclude reviewed external evidence from clinical rules', () => {
    const source = validateContentFile('source', sourceFile, sourceText).data as SourceDocument;
    const topic = validateContentFile('topic', topicFile, topicText).data as TopicNode;
    const externalNote: TopicNode = {
      ...topic,
      blocks: [
        {
          type: 'note',
          id: 'outside',
          tag: 'METH',
          text: 'Example',
          citation: { source: source.id, locator: { page: '1' } },
        },
      ],
    };
    const findings = checkIntegrity([externalNote], new Map(), new Map([[source.id, source]]));
    expect(findings.some((f) => f.message.includes('not permitted in clinical rules'))).toBe(true);
  });
});
