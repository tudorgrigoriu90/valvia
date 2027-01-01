# Public artifact isolation for Under Review

Reconciled January 1, 2027 against the newer frozen-build and independent
coordinator draft (#78, 432e3a6). This does not install or activate a publisher.
The reviewed workspace is an owner-only dynamic staging route; no real catalog,
artwork, review state, or private credentials belong in the repository or public
output. The original frozen stage bytes remain unchanged.

## One shared guard

Retain the existing `operations/staging/code/inspect_pages_artifact.py` shared
scanner, used by `inspect_public_tree.py`, tar sealing and independent archive
inspection. The current CI already runs it before browsers and again before
every build/report upload in both build lanes. Do not add a competing scanner,
reintroduce automatic Pages deployment, weaken either job or alter the required
evidence-step names. The same guard checks actual directory bytes and the exact
sealed tar. The extended scanner detects reserved owner-workspace paths,
markup, schema, asset and offline record signatures, common encoded markers and
structural key groups across chunks, including decoded gzip Pagefind content.
It rejects hidden paths (except root .nojekyll), private databases and archives,
links, nested gzip, malformed declared gzip and unsupported Brotli. Ordinary
clinical text saying "under review" is not a forbidden phrase. All errors are
generic and do not echo private bytes. Bounded supported encodings are defense
in depth, not arbitrary-data classification.

Run the shared tests in the existing mandatory staging-verification job:

```sh
python3 -B -m unittest discover -s operations/staging/tests -p 'test_*.py'
```

Actual final public isolation and sealing still run in both CI build lanes.
The independent verifier must observe the exact existing required steps and
exact artifact identity. No release authorization can be inherited from a prior
build.

## Independent feature tracks

One-click prototype approval is not implementation approval, clinical approval,
or publication consent. A clean unrelated correction can advance while another
feature and its private comments remain unfinished. Build the public candidate
from a clean reviewed source scope. The marker scanner cannot identify ordinary
unapproved public navigation or artwork. Compare the exact intended clean tree,
including routes, nav, assets, search and offline manifests; mixed output must
be rebuilt from clean source rather than editing a sealed tar. Keep the existing
disabled TEE placeholder and ensure the unfinished feature remains inaccessible.
No publication authority is introduced by this draft.

The focused synthetic tests check ordinary public content, exact tree/tar
equivalence, encoded and split workspace markers, compressed content, raw
records, private paths, and an independent two-track expected-manifest example.
The hosted tests verify the isolated prototype store and native review projection.
A real browser/session/operator acceptance test still requires a private,
verified host and explicit owner authorization.
