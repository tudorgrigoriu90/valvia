# /site: Astro application

Rendering layer only (ADR 0001): pages, layouts, components, styles and small client-side scripts.
All domain logic (loading, validation, units, discrepancies, history) is imported from [`/core`](../core/README.md).

| Path | Contents |
|---|---|
| `pages/` | Routes: `index.astro` (home), `[...path].astro` (one page per visible topic, URL = slugs from the root), `404.astro` |
| `pages/llms.txt.ts` | `llms.txt` for AI assistants: summary, rules of use, every topic page with values (CH-98, `core/site/llms.ts`) |
| `lib/content.ts` | Loads content once with the shared loader; the build fails on content errors |
| `layouts/Base.astro` | Page shell: header with wordmark, review banner, main, footer disclaimer, CSP, robots meta (`noindex` prop, 404 only), canonical URL and Open Graph tags (CH-96; descriptions from `core/site/seo.ts`), JSON-LD via the `website` / `reference` props (CH-97, `core/site/structured-data.ts`) |
| `components/` | `Logo`, `ReviewBanner` (decision PO-3: "Not yet clinically reviewed"), `Breadcrumbs`, `TopicList` (cards with a preview of the first subtopics), `CategoryIcon` (CH-110) |
| `lib/category-icons.ts` | Build-time lookup for the 206 approved navigation drawings in `lib/approved-pictograms.json`. Section, category and subtopic IDs own distinct 64 × 64 drawings. The title remains the accessible label. |
| `styles/global.css` | Design tokens (colours, spacing, radius, fonts) and base styles; light/dark via `prefers-color-scheme` |
| `lib/csp.ts` | Content Security Policy (ADR 0002/0004), emitted only in production builds |
| `public/` | Static files copied as-is (icon, social preview `og-image.png` from [`docs/assets`](../docs/assets/README.md)); `robots.txt` and `sitemap.xml` are written after the build by `pipeline/seo` |

Configuration: [`astro.config.mjs`](../astro.config.mjs). Base path and origin come from `VALVIA_BASE` and `VALVIA_SITE` (ADR 0002).

## Design tokens

Colours are CSS custom properties on `:root`, redefined for dark mode; brand colours (PO-12) are `--color-brand-navy` #0A2745 and `--color-brand-turquoise` #4FB7AE, and the logo parts take theirs from `--logo-*` tokens; every text/background pair meets WCAG 2.2 AA
(checked by axe in `tests/e2e/layout.spec.ts`). Touch targets use `--touch-target` (44 px, NFR-01). System font stack only.
While content is unreviewed, every page carries the review banner. Pages are indexed by search engines (decision PO-10).

## Layout (CH-110)

- **Home:** a compact header search and two independent collapsed disclosures, References and eligible Measurement Atlas methods; one card per top-level reference category with its
  pictogram, the first three subtopic titles and the topic count. On phones (< 30rem) the cards become two-column
  tiles without the preview.
- **Category pages:** the title repeats the pictogram of its incoming link. Subtopics are cards in a grid,
  groups preview their first subtopics. Value pages show a smaller pictogram beside the title.
- Card links are named by their title only (`aria-labelledby`); the preview is the link description
  (`aria-describedby`), so screen readers and tests address a card by its title.
- Add new approved drawings to `lib/approved-pictograms.json` by destination ID. Use the same 64 × 64 grid,
  3.2-unit round strokes and reviewed palette. Keep SVG geometry static and original. Check the rendered card
  at 24 px and update the catalogue test digest only after the new artwork has been reviewed.

## Interactive algorithms (CH-112)

- `DecisionTree.astro` renders every node of a redrawn flowchart once, as a card in a hidden pool. The script
  (`scripts/decision-tree.ts`) keeps one piece of state, the list of answers, and re-derives the visible path from it
  with `core/content/decision-path` (`walkPath`, `choose`): only the starting point, answered questions (chosen
  answer pressed), the open question or the outcome are shown. Changing an earlier answer drops every later one;
  **Start again** clears the answers. New cards fade in (not with reduced motion) and take focus.
- The graph is read back from the cards' `data-dt-*` attributes, so no inline data or script is needed (CSP).
- Without JavaScript the tree stays `hidden` and the whole static flowchart (`FlowChain`) is shown; with JavaScript
  it is kept in a collapsed "Whole algorithm, all branches" section, so every pathway stays reachable.
- Every `flowchart` is interactive (CH-113); adding an algorithm is a content change only. Removed cards leave a brief
  inert, `aria-hidden` copy that fades out (not with reduced motion). Guide: [`docs/algorithms.md`](../docs/algorithms.md).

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
