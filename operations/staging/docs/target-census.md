# Private baseline target census (local review-only milestone)

This adapter enumerates actual generated staging review contexts, not just
the original three synthetic rehearsal targets. It is intentionally **not**
a clinical approval, independently trusted release scope, real hosted review
record, or publication gate. No executable in this step deploys anything.
The protected hosted baseline remains browse-only.

## Reproduction and safeguards

Use a fresh private local workspace containing the exact already-verified
private preview in the fixed sibling `.valvia-private-preview` folder, and
the separately checked-out clean original source revision in
`valvia-review-source`. From the review branch, run
`node operations/staging/hosted/prepare-target-census.mjs`.
The operator checks the original Git revision and tree, requires a clean
source checkout, and verifies the entire generated candidate byte tree against
its immutable manifest. Output is a new local file only; it is not included
in the website or committed to the repository. No actual user records appear.

The graph contains opaque stable identifiers from route and structural
anchor, exact rendered or source payload digests, and explicit upstream
dependencies. It binds reference guides to the exact registered destination,
guide artifact bytes, Atlas acquisition frames/overlays, actual image bytes,
signals and instruction sections. It inventories named algorithm nodes from
their versioned structural headings. Topic source and evidence fingerprints
conservatively reopen related targets on an evidence change; shared renderer
changes reopen dependent material. An independently evidenced About-only
copy edit can remain localized to the About page and heading. Unknown or
unmapped source uses a broad source fingerprint rather than carrying an
approval based only on visible text.

## Actual private baseline evidence

For baseline 5f4f178f, the source revision and tree and private staging
digest were independently checked. 1,484 files, 564 marked documents, 7
legacy embedded documents and 3 redirects were inventoried. The graph contains
5,768 targets, including 972 value/context rows, 464 footnotes, 700 anchored
content blocks, all 849 structural algorithm nodes, 511 exact contextual guide
links and 344 destinations, 377 individual acquisition frames, 201 signal
panels, 314 named acquisition/measurement instruction sections and all 164
Atlas sources. All 5,768 targets registered in an isolated fresh SQLite ledger;
zero approvals were fabricated or imported.

Conservative fallback remains explicit: 511 unanchored blocks are covered by
whole-page review instead of claiming individual structural identities, one
page with anchored blocks lacks a matched topic slug, and the 7 legacy
embedded templates are whole-document targets. A full clinical source and UI
dependency reconciliation is still necessary before trusting scope for release.
Generated row identifiers containing ordinals are intentionally protected by
the broader topic-source digest so reordering or insertion cannot silently
carry an old approval. Dynamic algorithm/Atlas frame context must be attached
to the actual visible selection, not inferred from DOM position.

`compare-target-censuses.mjs` verifies a census digest, graph identity and
dependency topology, then proposes direct changes, propagated changes,
additions, missing targets requiring explicit withdrawal disposition, and
unaffected items. It does not declare any required set authoritative or
authorize publication. The baseline's all-pending, conservative target set
does not mean all existing Valvia content needs a new review for each release:
the next integration must independently verify a candidate's changed scope
and preserve exact previously approved dispositions only when provenance
allows it. No historical clinical approvals have been widened or promoted.
