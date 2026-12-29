import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { withBase } from '../../core/site/base-path';

/** Start the independent notice bootstrap as soon as the active page is parsed. */
export function preloadInsights(root: string, base: string): number {
  const chunks = readdirSync(join(root, '_astro'));
  function asset(pattern: RegExp) {
    const matches = chunks.filter((name) => pattern.test(name));
    if (matches.length !== 1 || !matches[0])
      throw new Error('Expected exactly one active Insights asset: ' + pattern.source);
    return withBase(base, '_astro/' + matches[0]);
  }
  const entry = asset(/^Insights\.astro_astro_type_script_index_0_lang\.[\w-]+\.js$/);
  const dependencies = [
    asset(/^insights\.[\w-]+\.js$/),
    asset(/^base-path\.[\w-]+\.js$/),
    asset(/^preload-helper\.[\w-]+\.js$/),
  ];
  const original = `<script type="module" src="${entry}"></script>`;
  const prioritized = `<script type="module" async src="${entry}"></script>`;
  const links = dependencies.map((href) => `<link rel="modulepreload" href="${href}">`).join('');
  const csp = /<meta\s+http-equiv="Content-Security-Policy"[^>]*>/i;
  let count = 0;
  function walk(directory: string) {
    for (const item of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, item.name);
      if (item.isDirectory()) walk(path);
      else if (item.isFile() && item.name.endsWith('.html')) {
        const html = readFileSync(path, 'utf8');
        if (!/<html\b[^>]*\bdata-insights="https:\/\//.test(html)) continue;
        if (!csp.test(html) || html.split(original).length !== 2)
          throw new Error('Missing unique active Insights entry');
        writeFileSync(
          path,
          html.replace(original, '').replace(csp, (meta) => meta + links + prioritized),
        );
        count++;
      }
    }
  }
  walk(root);
  if (!count) throw new Error('No active Insights pages to preload');
  return count;
}
