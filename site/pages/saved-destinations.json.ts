import type { APIRoute } from 'astro';
import { localPair } from '../../core/population/local-scope';
import { blockHeading } from '../../core/navigation/block-heading';
import { contentVersion } from '../../core/site/version';
import { cataloguePath, getCatalogue } from '../lib/catalogue';
import { getContent } from '../lib/content';

export const GET: APIRoute = () => {
  const { navigation } = getContent();
  const topics = navigation
    .visibleNodes()
    .filter((topic) => navigation.hasContent(topic.id))
    .map((topic) => ({
      id: 'topic:' + topic.id,
      title: topic.title,
      path: navigation.urlPath(topic.id),
      paired: (topic.blocks ?? []).filter((block) => localPair(topic, block)).map((block) => block.id),
      sections: Object.fromEntries((topic.blocks ?? []).map((block) => [block.id, blockHeading(block)])),
    }));
  const catalogue = getCatalogue();
  const models =
    catalogue?.pages.flatMap((page) =>
      page.kind === 'model' && page.valve !== undefined
        ? [
            {
              id: 'model:' + page.valve.id,
              title: page.position.label + ' · ' + page.valve.name,
              path: cataloguePath(catalogue, page.segments),
              sections: {},
            },
          ]
        : [],
    ) ?? [];
  return new Response(JSON.stringify({ version: contentVersion(process.env), destinations: [...topics, ...models] }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
