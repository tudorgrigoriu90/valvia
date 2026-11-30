# /site: Astro application

Rendering layer only (ADR 0001): pages, layouts, components, styles and small client-side scripts.
All domain logic (loading, validation, units, discrepancies, history) is imported from [`/core`](../core/README.md).

| Path | Contents |
|---|---|
| `pages/` | Routes: `index.astro` (home), `[...path].astro` (one page per visible topic, URL = slugs from the root), `404.astro` |
| `pages/llms.txt.ts` | `llms.txt` for AI assistants: summary, rules of use, every topic page with values (CH-98, `core/site/llms.ts`) |
| `lib/content.ts` | Loads content once with the shared loader; the build fails on content errors |
| `layouts/Base.astro` | Page shell: header with wordmark, review banner, main, footer disclaimer, CSP, robots meta (`noindex` prop, 404 only), canonical URL and Open Graph tags (CH-96; descriptions from `core/site/seo.ts`), JSON-LD via the `website` / `reference` props (CH-97, `core/site/structured-data.ts`) |
| `components/` | `Logo`, `ReviewBanner` (decision PO-3: "Not yet clinically reviewed"), `Breadcrumbs`, `TopicList` |
| `styles/global.css` | Design tokens (colours, spacing, radius, fonts) and base styles; light/dark via `prefers-color-scheme` |
| `lib/csp.ts` | Content Security Policy (ADR 0002/0004), emitted only in production builds |
| `public/` | Static files copied as-is (icon, social preview `og-image.png` from [`docs/assets`](../docs/assets/README.md)); `robots.txt` and `sitemap.xml` are written after the build by `pipeline/seo` |

Configuration: [`astro.config.mjs`](../astro.config.mjs). Base path and origin come from `VALVIA_BASE` and `VALVIA_SITE` (ADR 0002).

## Design tokens

Colours are CSS custom properties on `:root`, redefined for dark mode; every text/background pair meets WCAG 2.2 AA
(checked by axe in `tests/e2e/layout.spec.ts`). Touch targets use `--touch-target` (44 px, NFR-01). System font stack only.
While content is unreviewed, every page carries the review banner. Pages are indexed by search engines (decision PO-10).

## Search index (ADR 0004)

`npm run build` runs `pagefind --site dist` after Astro. Only leaf topics are indexed (`data-pagefind-body` on the
article); a visually hidden, `aria-hidden` line adds topic synonyms and the names, abbreviations and synonyms of every
parameter on the page (`core/navigation/search-terms.ts`) with a higher weight. Header, banner and footer are not indexed.
The index lives in `dist/pagefind/` and is loaded with a dynamic import from `<base>pagefind/pagefind.js` (CSP allows
`'wasm-unsafe-eval'`).

## Offline (TS-05.3.1–05.3.2)

`npm run build` ends with `tsx pipeline/pwa/cli.ts`, which writes `dist/sw.js`: every built page, asset and the
Pagefind index are precached (version = hash of all file contents). Pages are network-first with the cache as fallback;
assets are cache-first. `site/scripts/register-sw.ts` registers the worker with the base path as scope.
`manifest.webmanifest` is generated (`site/pages/manifest.webmanifest.ts`) so its URLs follow the base path.
