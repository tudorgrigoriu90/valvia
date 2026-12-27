# CH-155 · Approved TTE Measurement Atlas

## Release boundary

The clinician approved the complete TTE release including V21 and requested a full replacement. The reviewed baseline is `9d220b3adbe7bd1b216b780664827c15d9df3ad8`. All 19 original method URLs and 24 original signal URLs now serve their approved replacements. The other 121 methods have new canonical URLs. Only these 164 articles and the two directories belong in the public Atlas. Neither the old pilot nor the private authoring profiles supply public fallbacks.

The source is the approved data from `Valvia_TTE_Atlas_Engineering_Handoff.zip`. Its `RELEASE.json` has SHA-256 `a88fa6877617454072ae94ed7613038e5d870f9d5ae139b0a6adea8117560be1`. The server loader in `site/lib/tte-atlas.ts` pins the manifest, verifies every file under `release/tte-atlas/data`, and checks the exact approved identities, routes and revisions. The manifest also identifies the handoff's demonstration runtime. The app uses the integrated renderer under `site/atlas`. The verification covers the imported clinical data, while automated and visual tests cover the renderer. Keep the sealed files byte-identical. Obtain a new approved release for any clinical change. Do not refresh the expected digest to silence a failed check.

The public Atlas suppresses review banners only for the verified release. Echo by View retains its own review status and shared anatomical frames. No other clinical approval, guideline values, threshold logic or TEE content change. The old draft inputs remain available to the isolated tooling and shared view loader. They are excluded from public Atlas article generation.

## Navigation and artwork

- Home and the directory share the approved clinical and technique groups. Every canonical link is available in static markup. Repeated memberships are expanded on demand. The 24 signal anchors stay on the analysis hub.
- Preserve all 333 reference associations across 129 pages. Of 211 row associations, 209 have direct row shortcuts. Two adult methods, L04 and L09, point to paediatric fragments in the supplied CTRCD topic. Keep those destinations explicitly contextual and place their return links at topic level. The other 122 links are topic links. Never attach adult shortcuts to child criteria.
- The release has 388 acquisition associations. Echo by View links use a supported frame identifier. Unknown or repeated query parameters leave the approved initial selection unchanged.
- Static figures, per-entry interactive data and the seven specialised layouts share the same approved source. The layout documents are excluded from the sitemap and search. Serve them with the same content security policy, including the separate strain controller. No patient data are collected by the Atlas.
- Preserve both Doppler use cases in F06 and V08. Check the latter's paired view order, both PHT time displays, the starting measurements on M01, M08 and M09 and the rotated plane with shadow enabled on V21. Inspect the full teaching comparison and the print result on narrow and wide displays.

## Reproduction and release

Use the repository's Node version and a clean checkout. Use the existing CI environment for the default subpath. For the live domain layout, export both variables before building and testing.

```sh
export VALVIA_BASE=/ VALVIA_SITE=https://valvia-echo.se
npm ci
npx playwright install chromium
npm run verify
npm run lighthouse
```

The existing measurement join report at the start of the build describes the older YAML inventory. Its three mapped occurrences are independent of this Atlas. Use the approved catalogue and the post-build checks for this release.

The standard public build now ends with `node pipeline/measurements/check-tte.mjs dist`. This checks route identity, both hubs, canonicals, review text and the bidirectional Reference and Echo by View links in built HTML. Run the same command with the build environment to repeat it. It cannot certify anatomical placement. Check the actual art, keyboard controls, zoom, print, search and an upgraded offline profile before promotion.

The first root build contains 1,619 service-worker URLs with approximately 93.8 MB of uncompressed precache input, up from 935 URLs and 49.3 MB. This is a storage and first-install cost. Verify a device with limited available storage and a slow connection. Keep media and controls available offline. Do not silently drop parts of the Atlas when installation fails.

Deploy only after the branch passes the repository's checks and the owner authorizes a live release. Keep a complete previous build with its matching service worker. For rollback, restore both together and verify the prior cache activates. Do not combine old article HTML with new figures or reverse individual clinical changes separately.

## Interactive rendering integrity

The page carries the SHA-256 of its exact generated interactive JSON, including the hosting base. The browser verifies those bytes before decoding any clinical figure payload and accepts only the renderer's explicit HTML/SVG element, attribute, and same-origin artwork/route vocabulary. Both output slots are validated before replacing the initial static figure. A changed or unavailable payload preserves the approved initial display; the warning is an operational reload notice, not a change to clinical review status.

The sealed specialised HTML files are immutable review inputs rather than standalone production documents. The projection deliberately removes the empty display declaration in the original GLS template and extracts the controller under the site's CSP. Inflow and TAPSE scroll containers retain keyboard focus and are explicitly exposed as named regions in the projection. These technical transformations preserve the reviewed drawing bytes. Tests verify the emitted markup, not a modification to the sealed inputs.
