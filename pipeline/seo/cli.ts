/** Post-build step (CH-95): writes dist/sitemap.xml and dist/robots.txt with absolute URLs (run by `npm run build`). */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { indexablePaths, robotsTxt, siteRoot, sitemapXml } from './sitemap';

const dist = resolve(
  import.meta.dirname,
  process.env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1' ? '../../.atlas-release-candidate' : '../../dist',
);

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [relative(dist, path).split(sep).join('/')];
  });
}

const root = siteRoot(process.env);
const pages = indexablePaths(
  walk(dist)
    .filter((file) => file.endsWith('.html'))
    .map((file) => [file, readFileSync(join(dist, file), 'utf8')] as const),
);
const sitemapUrl = new URL('sitemap.xml', root).href;
writeFileSync(join(dist, 'sitemap.xml'), sitemapXml(root, pages));
writeFileSync(join(dist, 'robots.txt'), robotsTxt(sitemapUrl));
process.stdout.write(`sitemap.xml: ${String(pages.length)} page(s); robots.txt points to ${sitemapUrl}\n`);
