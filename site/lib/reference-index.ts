import { blockHeading } from '../../core/navigation/block-heading';
import { blockAgeApplicability } from '../../core/population/applicability';
import { blockCitations } from '../../core/values/citations';
import { getContent } from './content';

export function pathwayIndex() {
  const { bundle, navigation } = getContent();
  return navigation.visibleNodes().flatMap((topic) =>
    (topic.blocks ?? []).flatMap((block) => {
      if (block.type !== 'algorithm-reference' || !block.flowchart) return [];
      const source = bundle.sources.get(block.citation.source);
      return [
        {
          title: blockHeading(block),
          parent: topic.title,
          path: navigation.urlPath(topic.id) + '#' + block.id,
          age: blockAgeApplicability(topic, block),
          source: source ? (source.shortTitle ?? source.title) + ' · ' + String(source.year) : '',
        },
      ];
    }),
  );
}
interface SourceUse {
  topic: string;
  heading: string;
  path: string;
  locators: string[];
}
let sourceCache: Map<string, SourceUse[]> | undefined;
export function sourceUses() {
  if (sourceCache) return sourceCache;
  const { navigation } = getContent();
  const bySource = new Map<string, SourceUse[]>();
  for (const topic of navigation.visibleNodes()) {
    for (const block of topic.blocks ?? []) {
      for (const citation of blockCitations(block)) {
        const uses = bySource.get(citation.source) ?? [];
        uses.push({
          topic: topic.title,
          heading: blockHeading(block),
          path: navigation.urlPath(topic.id) + '#' + block.id,
          locators: citation.locators,
        });
        bySource.set(citation.source, uses);
      }
    }
  }
  sourceCache = bySource;
  return bySource;
}
