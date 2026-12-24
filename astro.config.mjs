// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { excludePrivateAssets } from './pipeline/build/private-exclusion.mjs';

/**
 * Valvia site configuration (ADR 0001, ADR 0002).
 * Origin and base path come from the environment so the same build works for
 * production (/valvia/ or / on a custom domain) and PR previews (/valvia/pr-preview/pr-N/).
 */
const site = process.env.VALVIA_SITE ?? 'https://tudorgrigoriu90.github.io';
const base = process.env.VALVIA_BASE ?? '/valvia/';

const privateAtlas = process.env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1';
if (privateAtlas && process.env.GITHUB_ACTIONS === 'true') throw new Error('Private Atlas preview is forbidden in CI');

export default defineConfig({
  site,
  base,
  output: 'static',
  srcDir: './site',
  publicDir: './site/public',
  outDir: privateAtlas ? './.atlas-private-preview' : './dist',
  trailingSlash: 'always',
  integrations: privateAtlas
    ? []
    : [
        {
          name: 'valvia-private-exclusion',
          hooks: {
            'astro:build:done': ({ dir, logger }) => {
              const removed = excludePrivateAssets(fileURLToPath(dir));
              logger.info(`Excluded ${String(removed.length)} private-only bundles before production indexing`);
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
    build: {
      assetsInlineLimit: 0,
    },
  },
});
