# Private provisional review service (local development only)

The exact verified census can now back an optional authenticated review API.
This is not enabled by the deployed UpCloud entry point. The public site,
private baseline, existing credentials and Caddy remain unchanged. It cannot
publish, authorize, import clinical approvals, or establish trusted changed
scope. It has no upload endpoint.

The store binds a single SQLite database to the expected candidate, exact
stage tree, source revision and validated graph digest. The operator must
provide those expected values from independently verified configuration, not
request input. Its database is outside the site tree, in a private directory
with a 0600 regular file. Only a verified owner session may list the exact
route's provisional review targets, retrieve bounded target history or write
a decision. Viewers can still browse; other roles have no review rights yet.
The API accepts only exact JSON shape, bounded request body, current
same-origin CSRF token, opaque registered target, candidate/graph/item digest,
optimistic version and per-actor idempotency key. A repeat with identical
payload returns the saved result, whereas reusing a key with different bytes
conflicts.

Positive provisional review is not clinical approval. Stale positive notes
are refused. A negative decision with stale candidate/graph/item/version is
retained against a known target in a quarantine state, advances the target
version and marks a persistent blocker. Later positives cannot clear the
blocker. The append-only event record includes original context and the
private bounded note; the user-facing history omits Google subject IDs.
A future independent disposition workflow must resolve blockers; there is no
override, deletion or release route yet. Requests for unknown target or
unrecognized action are refused. No patient information, search strings,
sensitive clinical records or identifiers should be entered in notes.

Local tests use invented fixture identities, candidate data and notes only.
Before any hosted enablement: implement and independently verify in-context UI
for exact visible route/row/guide/frame/panel/node, check every private state
directory and ancestor ownership, add storage bounds and retention/recovery,
validate server configuration and package, audit role revalidation and
deployment defenses, verify browser behavior, and explicitly authorize the
server transition. These are not completed by the API unit tests.
