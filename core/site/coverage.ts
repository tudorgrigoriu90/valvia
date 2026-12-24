import type { TopicNode } from '../../schema/generated/topic';
/** Editorial scope is independent of clinical review. */
export function coverageLabel(topic: Pick<TopicNode, 'coverage'>): string | undefined {
  if (topic.coverage === 'partial') return 'Partial coverage';
  if (topic.coverage === 'under-development') return 'Under development';
  return undefined;
}
