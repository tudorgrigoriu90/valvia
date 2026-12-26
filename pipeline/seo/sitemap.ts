/**
 * Search-engine files (CH-95, decision PO-10): every built page is indexable except those that carry a
 * `noindex` robots meta (404, slug redirect pages). The sitemap lists them with absolute URLs; robots.txt
 * admits every crawler, AI crawlers included.
 */
import { normaliseBase } from '../../core/site/base-path';

type Env = Readonly<Record<string, string | undefined>>;

const NOINDEX = /<meta\s+name="robots"\s+content="[^"]*\bnoindex\b/i;
const GENERATED = /^(?:_astro|pagefind)\//;

/** URL paths (relative to the base) of the built HTML pages that may be indexed, sorted. */
export function indexablePaths(files: readonly (readonly [string, string])[]): string[] {
  return files
    .filter(([file, html]) => file.endsWith('.html') && !GENERATED.test(file) && !NOINDEX.test(html))
    .map(([file]) => file.replace(/(?:^|(?<=\/))index\.html$/, ''))
    .sort((a, b) => a.localeCompare(b));
}

/** Absolute site root from the build environment, with the same defaults as `astro.config.mjs`. */
export function siteRoot(env: Env): string {
  return new URL(normaliseBase(env.VALVIA_BASE ?? '/valvia/'), env.VALVIA_SITE ?? 'https://tudorgrigoriu90.github.io')
    .href;
}

const escapeXml = (text: string): string =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

/** sitemaps.org XML with one absolute URL per page. */
export function sitemapXml(root: string, paths: readonly string[]): string {
  const urls = paths.map((path) => `  <url><loc>${escapeXml(new URL(path, root).href)}</loc></url>`);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/** robots.txt: all crawlers (search engines and AI assistants) may read every page. */
export function robotsTxt(sitemapUrl: string): string {
  return [
    '# Valvia: every page may be crawled and indexed, by search engines and AI assistants alike (decision PO-10).',
    'User-agent: *',
    'Allow: /',
    '',
    `Sitemap: ${sitemapUrl}`,
    '',
  ].join('\n');
}
