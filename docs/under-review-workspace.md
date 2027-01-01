# Under Review on private staging

Integrate and operate private design review on Valvia staging. Written for Valvia maintainers and staging operators. Updated 1 January 2027.

Decision recorded on 1 January 2027 for a private pilot on the staging draft reconciled above PR 78. The default service entry points remain unchanged. The owner must authorize any hosted cutover separately. No clinical content, analytics, production routes, DNS, access lists or publication rights change.

## Design

The workspace is a dynamic route in the existing authenticated gateway. This lets the owner open it without changing a single byte of a frozen candidate. An Astro route or a client-side host switch would put private code or links in the public build. Changing a verified preview file in place would also invalidate its manifest, graph binding and review evidence.

| Surface | Authoritative source | Permitted action |
| --- | --- | --- |
| Prototypes | Maintainer-reviewed catalog and bounded renderer set | One-click Approve for a pending current version, anchored feedback and inspection of prior versions |
| Implemented changes | Verified candidate census and native ReviewStore | Inspect one page and its native latest history, then open the actual page to act |
| Archive | Immutable prior prototype records and feedback | Read only |
| Publication | Existing independent release process | No action, credential or endpoint here |

The implementation tab lists pages with required targets. The current native interface cannot prove a global change list, retention, missing coverage or release readiness. The view deliberately labels counts as page-local. Native history returns up to 100 entries per target. Native review decisions stay in their real visual context. A prototype approval cannot submit them.

```mermaid
sequenceDiagram
    actor Owner
    participant Gateway
    participant Workspace
    participant Designs as Prototype store
    participant Review as Native review
    Owner->>Gateway: Open Under Review
    Gateway->>Gateway: Validate transport, roster and session
    alt Workspace enabled and current owner
        Gateway->>Workspace: Serve private screen
        Owner->>Gateway: Approve current design
        Gateway->>Workspace: Supply verified identity
        Workspace->>Gateway: Recheck owner after reading request
        Workspace->>Designs: Validate version, digest and retry key
        Designs-->>Owner: Return outcome and refresh state
        Owner->>Workspace: Select candidate page
        Workspace->>Review: Read verified targets
        Review-->>Workspace: Return statuses and holds
        Workspace-->>Owner: Show page and open candidate link
    else Disabled or unauthorized
        Gateway-->>Owner: Refuse private data
    end
```

## Integration and failure behavior

- Keep `server.mjs`, `server-review.mjs` and `server-review-rotation.mjs` available unmodified in function as normal entry choices. Only the two explicit workspace wrappers supply a workspace factory. They preserve the original fixed paths, binding checks, reviewed source revision and, for the policy successor, verified migration receipt. Never choose a different wrapper merely to get past a startup refusal.
- With a matching wrapper installed, sign in through Google and use **Account / sign out → Under Review** or go to `/_workspace/`. An optional rebuilt private banner probes `/_workspace/access` after native review has mounted. It displays the shortcut only for a matching candidate, graph and stage with publication disabled. An unavailable workspace leaves the normal review controls functional. Existing frozen pages cannot acquire this link without a separately verified change.
- Render all response data, comments and design text using programmatically constructed DOM nodes and text properties, never HTML-string insertion. The exact hash-verified artwork is served from enumerated, owner-only same-origin SVG routes with a sandboxed no-resource policy; no response-provided image URL is assigned to the DOM. Candidate links are restricted to verified same-origin candidate paths.
- All workspace assets and endpoints run behind owner checks. Signed-out requests cannot read private data. No static fallback can serve the reserved namespace. Session revocation, roster removal, invalid Origin or token, an oversized request, an extra field or a changed item prevents a new write. The browser keeps unsent drafts in memory only. Recheck history after any uncertain save. Close private tabs after sign-out.
- The prototype writer accepts only a versioned design intent. The sole private SQLite store for these actions is `/var/lib/valvia-staging-workspace/prototypes.sqlite`. It never writes to the native ledger or changes the existing migration schema. See `docs/review-prototype-store.md`. A stale positive, duplicate with a different payload, archived record or missing known ID cannot turn into an approval.
- Comments are non-blocking. Changes requested, Investigate and Rejected are persistent holds even on later versions. The pilot has no unblock action. Stop and seek an explicit owner disposition and a separately reviewed resolution procedure. Never reset a database, rename an item or clear evidence to work around a hold.
- The binding ties the catalog to the current candidate, graph and stage. Design identity includes the item fields, revision, artwork hash and hashes of the exact HTML, script and CSS served at startup. The archive flag is a one-way lifecycle change. Rebinding an unchanged design does not create implementation credit. Changing renderer bytes, even through formatting, or the artwork invalidates old fingerprints. Freeze these bytes after first use. A renderer upgrade requires a tested history-preserving transition with versioned assets before replacing any existing renderer. A changed record using the same renderer needs only a new revision with its predecessor archived.
- The same authenticated gateway process accesses both stores under one OS account. Database separation prevents accidental schema and decision crossover in these handlers. It does not isolate a compromised gateway process. Only trusted, peer-reviewed code may run here. Keep code root-owned, the service unprivileged, and private review material outside the public Git repository. The public repo can contain the generic code, tests and docs. Keep real catalogs, identities, screenshots, decisions and feedback private.
- Private HTML has no external script, analytics, upload parser, arbitrary HTML renderer, service worker, offline sync or publication control. Each new interactive design needs a trusted renderer. Never serve a downloaded standalone demo inside the authenticated origin.

## Catalog and operations

Read root-owned, single-link regular files `/etc/valvia-staging/workspace.json` (at most 262144 bytes) and `/etc/valvia-staging/workspace-art.json` (at most 786432 bytes, exact packaged digest) with group read access for the staging service, mode 0640. The catalog has exactly `schema` = `valvia-review-workspace.v1`, `candidate`, `graph`, `stage` and `items`. Use the already verified active binding. The package helper emits the minimal catalog. It cannot certify the binding.

Each item consists of a stable lowercase alphanumeric hyphenated `id` (96 characters), positive integer `revision`, `title` (140), `question` (360), `body` (3200), `renderer` (text, fac, fac-detail or library) and boolean `archived`. Lengths are maxima in UTF-16 units. Each ID begins at revision 1. Include every consecutive revision. Archive all earlier revisions. At most 128 distinct IDs and 256 total records fit in the pilot, subject to the byte limit. Keep a stopped consistent backup of both stores, binding, catalog, trusted assets and service version. Use a single running instance. Check resource headroom separately.

Roll back by restoring the prior verified entry point, code and unit configuration while retaining the extra private state for investigation. Preserve the active native ledger and its binding. Never downgrade a rotated ledger or restore over newer feedback. A configuration refusal must leave the feature off until reconciled.

## Release boundary

Only the private gateway serves the workspace. Keep it outside Astro, Pagefind, the offline cache, site artifacts and all other public assets. See `docs/review-isolation.md` for the separate build and upload checks. Review the workflow change independently and update any trusted workflow pin through its established authorization process. The current public main still has its legacy deployment path; the draft parent freezes public builds and contains no automatic publishing job. Do not merge this draft before coordinated protection and separate publisher acceptance. An owner action in this UI cannot merge anything or authorize a deployment.
