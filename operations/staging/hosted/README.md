# Private baseline hosting candidate (not a production publisher)

This is the next isolated hosting step after the green phase-one draft PR #68.
It is **not** the synthetic review service. It builds the actual current main
revision, with no fictional correction, and serves a hash-verified immutable
private baseline. Real review mutations and release authorization are deliberately
not exposed until the complete trusted review target graph and registry exist.
The ordinary website and current Insights collection are unaffected.

## Evidence

- Source main `5f4f178f54166cadec64110c77397062a3afaf18`, no clinical changes.
- Build with pinned Node 22.23.4; `prepare-baseline.mjs` accepts no CLI path,
  uses a fresh sibling workspace, and never enables analytics, offline or
  production publishing. It uses exactly the previously tested source adapter
  with the fictional edit disabled. The private preview has an exact labelled
  candidate and logout entry; generated site links and inspection pass.
- The Google client is pinned (`google-auth-library` 11.4.1), its production
  dependency audit found no vulnerabilities. The actual provider uses Google's
  library to verify the ID token and additionally validates nonce, subject,
  exact audience and issuer, and verified email. Code flow requests only
  `openid email`, with state, PKCE S256 and no offline access. See the
  [Google OpenID Connect docs](https://developers.google.com/identity/openid-connect/openid-connect).
- The session store uses opaque random server-side sessions, host-only Secure,
  HttpOnly cookies, 30-minute idle and 8-hour absolute expiry. A root-owned
  roster is checked per request, so removal revokes access immediately. A
  Google account not matched to an approved stable subject may see an
  enrollment identifier only if separately allowlisted by Gmail address;
  it cannot browse until the administrator binds the subject. No identity
  headers, public review endpoints, publishing credentials or real telemetry.
- Local HTTP gateway tests use a synthetic identity provider, not a Google
  account, and test exact Host, HTTPS forwarding, wrong origin, CSRF, replay,
  revocation, expired sessions, direct anonymous assets and unknown routes.
  The actual Google authorization URL's scopes, callback, nonce and PKCE are
  checked separately without a real login. A loopback TLS browser test uses a
  synthetic session to test real staging content (desktop and mobile), exact
  FAC frame context, no cache/worker, logout and denied offline reopening.
  **Real OAuth and server operation remain unverified until the live setup.**

## Before server installation

1. Read only host capacity and service health. Preview is about 98 MiB on disk;
   the local preflight and immutable snapshot measured about 174 MiB peak RSS
   before a browser (browser not required on host). Allow extra headroom for
   Google and Node, request buffers, OS, Insights and filesystem. Do not spend
   money or resize without the owner's approval.
2. Create a distinct `valvia-staging` service account with no login and no
   Insights group/access. Use new root-owned `/opt/valvia-staging`,
   `/etc/valvia-staging`, `/srv/valvia-staging/site`; only the stage service may
   read the separate OAuth credentials and roster. Stage source and content
   are read-only to the service; do not install any new dependencies into the
   existing Insights process or user directories. Validate pinned Linux Node
   24 runtime and dependencies separately. The examples are not yet installed.
3. Register a **new** staging web OAuth client (not the existing Insights
   client). Exact authorized callback:
   `https://staging.valvia-echo.se/auth/callback`. Use Google's account
   configuration and owner-approved test users. Transfer its JSON directly
   to the separate server directory over encrypted SSH, never chat or Git.
4. Install `oauth.json`, `candidate.json`, `members.json`, `enrollment.json`
   into the root-owned config directory as `root:valvia-staging`, mode 0640.
   Set `members.json` to an array of objects with exact verified Gmail email,
   Google stable subject and role (`owner`, `engineer`, `reviewer`, `viewer`).
   Start empty; `enrollment.json` is an explicit array of owner-approved
   Gmail addresses only. After those people successfully perform Google login,
   use the presented enrollment identifier to bind their accounts in the
   roster and remove enrollment permission. Other accounts cannot see an
   identifier. A role here only permits private preview browsing; real review
   and owner release APIs are not implemented or reachable in this origin.
5. Transfer the verified baseline manifest and exact site archive securely;
   reject links, extra files, mismatched digest, or fictional fixture output.
   The executable starts only with the pinned baseline, verifies the tree and
   preflight before listening and refuses a simulation or publishing flag.
   A separate operator must control the candidate and verify its trusted CI
   provenance for future releases. The server does not build source or execute
   uploaded code, and does not have any production or GitHub credentials.
6. Validate the example systemd unit against the host capacity and runtime
   before enabling it. Check that the bound socket is `127.0.0.1:7402` (no public
   port). Keep the shared Caddy service active. Inspect existing configuration
   (without exposing OAuth secrets) and ensure the new host block has no
   access log or external forwarding of queries/headers. Validate complete
   candidate Caddy config, graceful reload only, and check existing `counts`,
   `insights`, and public site before/after without submitting data. Never
   use a whole-server/shared-storage rollback; remove only the staging block,
   stop only the staging service and restore only staging files.
7. Before a DNS change, test the protected route and TLS in isolated resolver
   or loopback (test-only certificate). Then add **only** the new staging DNS
   record at Loopia, with explicit name/IP verification. Confirm public TLS,
   anonymous page+asset+API denial, Google signin, exact authorized identity,
   unapproved identity denied, roster revocation, logout and deep-link context.
   No public release, no production collection, no offline cache or worker.

## Reproduction

Run in the existing isolated clone after populating the pinned site dependency
cache and Node runtime. Use a fresh sibling preview directory each time.

```sh
node --test operations/staging/tests/*.test.mjs operations/staging/hosted/tests/*.test.mjs
node operations/staging/hosted/prepare-baseline.mjs
```

The supplemental browser test uses a locally generated temporary TLS
certificate and isolated Chromium in the test-only workspace. It does not
use a real Google account, does not contact the public staging hostname, and
must not be deployed. See `tests/browser-preview.mjs` for exact paths. The
private preview package has no owner approval or publishing endpoint. The
later full review and controlled publication work still requires trusted
CI receipts, complete dependency mapping, private review records, atomic
registry transitions, repository administrator protections and the rollback
exercise before it is relied on for production release decisions.
