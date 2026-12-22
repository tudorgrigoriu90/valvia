/** llms.txt for AI assistants (CH-98, decision PO-10): summary, rules of use and every topic page with values. */
import type { APIRoute } from 'astro';
import { withBase } from '../../core/site/base-path';
import { llmsTxt } from '../../core/site/llms';
import { cataloguePath, getCatalogue } from '../lib/catalogue';
import { getContent } from '../lib/content';

export const GET: APIRoute = ({ site }) => {
  const { navigation } = getContent();
  const root = new URL(withBase(import.meta.env.BASE_URL, '/'), site ?? 'https://tudorgrigoriu90.github.io').href;
  const withValues = navigation.visibleNodes().filter((topic) => navigation.hasContent(topic.id));
  const sections = navigation.visibleRoots().map((top) => ({
    heading: top.title,
    links: withValues
      .filter((topic) => topic.id === top.id || navigation.ancestors(topic.id)[0]?.id === top.id)
      .map((topic) => ({
        title: topic.title,
        path: navigation.urlPath(topic.id),
        detail: navigation
          .ancestors(topic.id)
          .slice(1)
          .map((node) => node.title)
          .join(' › '),
      })),
  }));
  const catalogue = getCatalogue();
  const prostheses =
    catalogue === null
      ? []
      : [
          {
            heading:
              'Prosthetic valve catalogue (ASE 2024 appendix and separately draft-labelled study observations by exact model, size and cohort)',
            links: catalogue.pages
              .filter((page) => page.kind === 'position')
              .map((page) => ({
                title: `${page.position.label} prostheses`,
                path: cataloguePath(catalogue, page.segments),
                detail: '',
              })),
          },
        ];
  const text = llmsTxt({
    root,
    sections: [...sections.filter((section) => section.links.length > 0), ...prostheses],
    pages: [
      { title: 'About Valvia', path: 'about/', detail: 'intended use, sources and limitations' },
      { title: 'Content status', path: 'status/', detail: 'coverage and review status of every topic' },
      { title: "What's new", path: 'whats-new/', detail: 'latest content changes' },
      { title: 'Sitemap', path: 'sitemap.xml', detail: 'every page' },
    ],
  });
  return new Response(text, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
