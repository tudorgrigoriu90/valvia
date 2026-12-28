import { compareText } from '../../core/compare-text';
/** Post-build step: writes dist/sw.js with the precache list (run by `npm run build`). */
import { readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { analyticsConfig } from '../../core/site/analytics';
import { normaliseBase } from '../../core/site/base-path';
import { inactiveInsightsAssets, precacheUrls, renderServiceWorker, versionOf } from './service-worker';

const dist = resolve(
  import.meta.dirname,
  process.env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1' ? '../../.atlas-release-candidate' : '../../dist',
);
const base = normaliseBase(process.env.VALVIA_BASE ?? '/valvia/');

function walk(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [relative(dist, path).split(sep).join('/')];
  });
}

let files = walk(dist).sort(compareText);
if (analyticsConfig(process.env)?.mode !== 'active') {
  const dormant = inactiveInsightsAssets(files, (file) => readFileSync(join(dist, file), 'utf8'));
  for (const file of dormant) unlinkSync(join(dist, file));
  const excluded = new Set(dormant);
  files = files.filter((file) => !excluded.has(file));
}
const version = versionOf(files.map((file) => [file, readFileSync(join(dist, file), 'utf8')] as const));
const urls = precacheUrls(files, base);
writeFileSync(join(dist, 'sw.js'), renderServiceWorker(urls, version, base));
process.stdout.write(`sw.js: ${String(urls.length)} URLs precached, version ${version}\n`);
