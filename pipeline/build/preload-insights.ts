import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withBase } from '../../core/site/base-path';

/** Discover the optional module at HTML parse time, but leave execution and consent to the search entry. */
export function preloadInsights(root: string, base: string): number {
  const chunks = readdirSync(join(root, '_astro')).filter((name) => /^insights\.[\w-]+\.js$/.test(name));
  if (chunks.length !== 1 || !chunks[0]) throw new Error('Expected exactly one active Insights module');
  const href = withBase(base, '_astro/' + chunks[0]);
  const link = `<link rel="modulepreload" href="${href}">`;
  let count = 0;
  function walk(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() && entry.name.endsWith('.html')) {
        const html = readFileSync(path, 'utf8');
        if (!/<html\b[^>]*\bdata-insights="https:\/\//.test(html)) continue;
        if (!html.includes('</head>')) throw new Error('Active Insights page has no head');
        if (!html.includes(link)) writeFileSync(path, html.replace('</head>', link + '</head>'));
        count++;
      }
    }
  }
  walk(root);
  if (!count) throw new Error('No active Insights pages to preload');
  return count;
}
