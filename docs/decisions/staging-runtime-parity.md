# Independent staging / production runtime parity

**Status: non-publishing design and baseline diagnostic.** A passing comparison
is not clinical approval, release authorization or permission to serve a new
candidate. The existing private preview and public Pages deployment remain
unchanged until an independently approved transition.

## Why compare the rendered runtime as well as the content

Private staging intentionally omits production Insights and offline storage,
adds contextual review identifiers, and disables public reports. The approved
production artifact and exact review candidate therefore cannot be compared by
raw tree equality alone. A trusted independent operator verifies both immutable
tree digests, then accounts for each difference. Unknown content, assets,
search postings, clinical dependencies, CSP or runtime differences block a
real parity receipt; do not normalize arbitrary text or data to force a pass.
The original clinical approval ledger is separate from this engineering result.

```mermaid
sequenceDiagram
    participant T as Trusted independent operator
    participant P as Sealed public artifact
    participant S as Private review candidate
    participant D as Read-only diagnostics
    participant R as Release registry
    T->>P: Independently verify archive and tree identity
    T->>S: Independently verify stage identity
    T->>D: Compare exact verified projections
    D->>D: Clinical DOM/artwork, module bindings, search index
    D->>D: Explicit policy, security and runtime differences
    alt Any unexplained difference or missing evidence
        D-->>T: Hold; retain exact findings
        T-->>R: Block or withhold parity receipt
    else All independent comparisons and runtime drills complete
        D-->>T: Bound evidence for review
        T->>R: Separate trusted signed receipt, not a publish action
    end
```

## Pinned baseline comparison [5f4f178f]

- Source tree and dependency lock match the exact currently published commit.
  The archived production tree contains 1,490 files; the actual current private
  review tree contains 1,487 files. The first-pass `parity-diagnostic.mjs`
  compared 571 rendered main documents, 387 byte-identical clinical assets,
  and seven embedded templates whose sole difference is robots indexing. It
  found no unclassified clinical main or artwork changes. About and Privacy
  are independently reviewed policy exceptions, not ignored documents.
- `module-parity.mjs` verifies both tree digests, matches unique logical
  chunk identities and compares syntax trees using ESLint's locked lexical
  scope analysis (`espree` 11.2.0, `eslint-scope` 9.1.2). It normalizes exact
  known asset addresses and local lexical binding identities; property/global
  names, import/export names (apart from the explicitly verified `base-path`
  export mapping), strings, numeric data and tagged-template raw content remain
  significant. Dynamic-code or unrecognized generated syntax is unclassified.
  For this pinned baseline only, exact reviewed engineering substitutions for
  four offline registration/indicator statements, method IDs and frame/panel
  IDs are separately accounted for. The old production-only reporting, Insights
  and offline modules must be absent in staging. All 16 changed module pairs
  reconcile; 25 other hashed JS assets are byte-identical. This is diagnostic
  equivalence, not a substitute for browser runtime proof or a release grant.
- `pagefind_parity.py` validates Pagefind 1.6.0's fixed CBOR schema against the
  [upstream pinned decoder](https://github.com/Pagefind/pagefind/blob/860a4ea87e7a52379520f9eaefd0f8a6b23eb462/pagefind_web/src/index.rs)
  and [metadata schema](https://github.com/Pagefind/pagefind/blob/860a4ea87e7a52379520f9eaefd0f8a6b23eb462/pagefind/src/index/index_metadata.rs).
  The builds assign different local document numbers; decode those deltas back
  to their stable fragment IDs. Compare the complete term map: all packed
  weighted locations and metadata locations, diacritic variants, document word
  counts, groups, meta fields and chunk memberships/bounds. Every fragment and
  runtime asset remains byte-identical. Actual baseline result: all 438 page
  fragments, 22 index chunks, 11,164 terms, 83,150 postings, four variant forms,
  11 runtime assets match. No term, weight or clinical search destination is
  omitted from the test. Future filters/sorts, different format versions,
  unknown CBOR types and additional chunks fail closed until implemented and
  independently verified.
- Other generated differences: finder, algorithm and saved-reference payloads
  match apart from exact build labels; the `llms.txt` file differs only in the
  staging origin; staging deliberately blocks indexing (`robots.txt`) and
  lacks the public worker, install manifest and XML sitemap. The staging review
  CSS/JS and banner are isolated, reviewed layers. Public report/Insights/worker
  runtime remains absent from the private build. All 96 originally listed
  nonclinical/generated changed paths have a classified purpose, subject to
  their exact tree bindings and independent runtime/policy review.
- The private baseline currently displays some public-only privacy wording
  (account-free access, GitHub Pages as host and absent private contact). That
  is inaccurate if read as a description of the private Google-authenticated
  UpCloud service. It must not be used as approval of the staging notice. The
  `buildPrivateReviewPolicyPreview` local-only successor explicitly distinguishes
  public and private service, private sign-in, session and review records,
  no production telemetry, and the already established private contact. The
  old hosted candidate and its binding remain unchanged. The new candidate has
  a distinct ID (`-policy-v3`) and the existing server denies it until a separate
  authorized, verified candidate transition is designed and applied. Obtain
  owner review of wording and retention/handling policy before actual activation.

## Acceptance and future releases

Run both tools against independently obtained unpacked regular file trees and
expected exact digests. The tools emit `publicationEligible: false` even when
all comparisons pass. Run actual protected/private and public runtime journeys,
clinical dependency scope and review evidence, exact final protection and
publisher checks separately. Preserve the existing full CI and production
privacy/consent controls. Never turn provisional staging comments into clinical
approval automatically, or send staging search terms to the real receiver.

For a different source revision, rebuild from the exact final commit and
review generated substitution changes; do not reuse the pinned baseline hashes
in a new release. For new search-index features update the independent format
checker and exercise tampered/missing/extra terms, posting weights and fragments.
A real parity receipt must be signed by a separately trusted verifier and bind
both exact artifacts, independent scope and runtime evidence; a local report is
not a key or approval. No improvement to the review interface is introduced here.
