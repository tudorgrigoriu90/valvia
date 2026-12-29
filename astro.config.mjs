// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { MVP_LOCKED } from './core/site/mvp.ts';
import { excludePrivateAssets } from './pipeline/build/private-exclusion.mjs';
import { analyticsConfig } from './core/site/analytics.ts';
import { preloadInsights } from './pipeline/build/preload-insights.ts';

/**
 * Valvia site configuration (ADR 0001, ADR 0002).
 * Origin and base path come from the environment so the same build works for
 * production (/valvia/ or / on a custom domain) and PR previews (/valvia/pr-preview/pr-N/).
 */
const site = process.env.VALVIA_SITE ?? 'https://tudorgrigoriu90.github.io';
const base = process.env.VALVIA_BASE ?? '/valvia/';

const privateAtlas = process.env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1';
const releaseRehearsal = process.env.VALVIA_DRAFT_RELEASE_REHEARSAL === '1';
const releaseCandidate = process.env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1';
const publishedDraft =
  !privateAtlas && !releaseRehearsal && !releaseCandidate && existsSync('release/atlas-draft/publication.json');
if (
  releaseCandidate &&
  (privateAtlas || releaseRehearsal || process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
)
  throw new Error('Local production candidate cannot run in CI or with another review flag');
if (releaseRehearsal && (privateAtlas || process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true'))
  throw new Error('Local release rehearsal cannot run with private preview or in CI');
if (privateAtlas && process.env.GITHUB_ACTIONS === 'true') throw new Error('Private Atlas preview is forbidden in CI');

export default defineConfig({
  site,
  base,
  output: 'static',
  srcDir: './site',
  publicDir: './site/public',
  outDir: privateAtlas
    ? './.atlas-private-preview'
    : releaseRehearsal
      ? './.atlas-release-rehearsal'
      : releaseCandidate
        ? './.atlas-release-candidate'
        : './dist',
  trailingSlash: 'always',
  integrations: privateAtlas
    ? []
    : [
        {
          name: 'valvia-private-exclusion',
          hooks: {
            'astro:build:done': ({ dir, logger }) => {
              const removed = excludePrivateAssets(
                fileURLToPath(dir),
                releaseRehearsal || releaseCandidate || publishedDraft,
                MVP_LOCKED,
              );
              logger.info(`Excluded ${String(removed.length)} private-only bundles before production indexing`);
              if (analyticsConfig(process.env)?.mode === 'active') {
                const count = preloadInsights(fileURLToPath(dir), base);
                logger.info(`Preloaded optional Insights on ${String(count)} active pages`);
              }
            },
          },
        },
      ],
  // The dev toolbar injects inline scripts that the CSP forbids; keep dev and production alike.
  devToolbar: { enabled: false },
  build: {
    format: 'directory',
    // CH-15: styles are inlined to avoid a render-blocking request; pipeline/csp adds their hashes to the
    // CSP (no 'unsafe-inline'). Scripts are never inlined (ADR 0002).
    inlineStylesheets: 'always',
  },
  vite: {
    // Compile out all transport references in notice-only and private builds.
    define: {
      __VALVIA_INSIGHTS_ACTIVE__: JSON.stringify(
        !privateAtlas && !releaseRehearsal && !releaseCandidate && process.env.VALVIA_INSIGHTS_MODE === 'active',
      ),
    },
    build: {
      assetsInlineLimit: 0,
    },
  },
});
