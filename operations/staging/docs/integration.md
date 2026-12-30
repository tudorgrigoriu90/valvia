# Integration contract

**Implemented** means local executable behaviour. **Proposed** means work still required before hosting or release. The service must accept authenticated requests and validated CI payloads. The included classes assume their callers are trusted.

## 1. Review state and release state • implemented

Use `Desk` as the integration boundary. Keep exactly one database for the active release across its revisions. For local trials use `new Desk()`. For restart tests pass a private SQLite filename. Store it outside all static files. Always call `close()`. See [the executable example](../examples/rehearsal.mjs) for full inputs.

| Method | Contract |
|---|---|
| `register({release,build,targets,previous,version},actor)` | Engineer. Use null and 0 for the first candidate. Thereafter use the last candidate ID and current desk version. Register the complete target graph. A different release ID or stale predecessor is rejected. |
| `current()` | Internal summary including build, version, epoch, review, checks, findings, blockers, ready, approvalKey and canRelease. Restrict its fields by role before display. |
| `review({candidate,target,version,action,note,level},actor)` | Compare the expected target version, starting at zero. Item writes and release changes commit together. An informational comment omits level. A risk-labelled comment becomes a blocking investigation. |
| `command({candidate,epoch,type,...},actor)` | Accept only explicitly authorised commands from the table below. Reject obsolete candidates. Accept delayed negative reports on the current candidate. |
| `history(candidate,target)` and `events()` | Private records. Return only relevant, authorised fields to clients. |

Build inputs are `id`, `revision` (full 40-character Git SHA), `stage` and `artifact` (distinct tree digests), `paths` (complete changed path set), `impact`, `verifiedCopy` and `required` (mandatory IDs from a separate scope check). Also bind the final verified run, attempt, metadata, config digest, archive ID and digest, source tree, prior rollback ID and approval deadline to the build record before registration. Additional JSON fields on the build are included in the decision key. Validate them independently. The policy cannot attest to their truth.

| Command | Authority and evidence | Effect |
|---|---|---|
| `finding` | Reviewer, owner, engineer or trusted CI. Unique key, note, level of bounded, serious or unknown. | Opens an incident and resets checks and permission. |
| `disposition` | Engineer. Key and explanation of corrective action. | Requests confirmation for this candidate and resets evidence. |
| `resolve` | A different reviewer or owner. Key and explicit confirmation. | Clears the finding for this candidate. Evidence must be fresh. |
| `test` | Trusted CI adapter only. Name, pass or fail, and verified evidence reference. | A known check failure including an optional broader check escalates to full. A pass cannot clear an incident. |
| `authorize` | Owner. Supply the precise `approvalKey` from the displayed ready snapshot. | Confirms one decision. Refuse on different evidence, target versions or build. |
| `revoke` | Any allowed role. Explanation required. | Removes clearance and resets evidence. A newly discovered defect also requires a finding. |

`version` on the desk counts committed mutations. The per-target version detects edits from another session. `epoch` identifies a round of test evidence. A result from an earlier round cannot satisfy a new round. `canRelease` means that the **local policy** is satisfied. It changes no external service and is insufficient for publication by itself.

An item flagged `investigate` or `rejected` always escalates to full. A request for changes defaults to full unless explicitly bounded. A fresh build invalidates the release decision and opens every release-wide finding for current-build confirmation. Item-specific decisions follow [the dependency ledger](ledger.md). Approving an issue requires an engineer's ready handoff and a different reviewer. Record multiple concerns on the same item together or use separate release findings for individually tracked problems.

## 2. Build adapter • utilities implemented, extraction proposed

In a trusted isolated job, resolve changed files against the **last deployed version**, including renames and deletions. Compare against both PR base and proposed merge. Full review is the fallback for any unmapped or uncertain impact. Do not infer safety from line count, file extension or a label supplied by the PR.

```js
import { targetDigest, fileManifest } from './code/manifest.mjs';
import { inspectStage } from './code/inspect-stage.mjs';

const stage = inspectStage(stageDir);
if (!stage.ok || stage.candidate !== id) throw Error('Staging preflight failed');
const stagedTree = fileManifest(stageDir);
const publicTree = fileManifest(productionDir);
const linkTarget = {
  id: 'reference.fac.link',
  scope: 'adult.tte',
  digest: targetDigest('reference-guide', {
    route: actualSourceRoute, method: actualAtlasMethodId,
    panel: 'measurement', frame: actualFrameId, overlay: actualOverlayId
  }),
  dependsOn: ['atlas.frame-selector'],
  required: true
};
```

This is adapter pseudocode. Populate variables from the repository. Include all clinically meaningful inputs and source locators, policy versions and relevant shared assets. For rendered numbers preserve the display text as well as the machine value. Feed plain JSON payloads only. Independently validate rendering, required scope and graph completeness before recording any pass.

```sh
node code/inspect-stage.mjs dist-staging
node code/manifest.mjs dist-staging > stage-manifest.json
node code/manifest.mjs dist-public > public-manifest.json
node code/manifest.mjs unpacked-public "$EXPECTED_PUBLIC_TREE" > checked-manifest.json
```

Use fresh read-only trees on a case-sensitive filesystem. Keep outputs outside those trees. A tree digest covers relative paths and file bytes. Record the archive digest separately. Validate the archive, origin, exact file list and provenance **before** extraction to the isolated job. Refuse unexpected entries, links, devices, absolute paths and unsafe traversal. Confirm the trusted manifest again after transfer. A digest measures equality and cannot establish who built the package.

## 3. Service and browser • proposed

- Put an HTTPS reverse proxy on the UpCloud host. Bind the private service to a loopback address or Unix socket. Serve only immutable static site folders. Keep deploy keys, release registry, notes and SQLite outside the document root. Use a separate service user, storage and backups from Insights. Verify the available UpCloud capacity before deciding whether a separate VM is useful.
- Use maintained Google OpenID Connect middleware. Register a staging-only client with one exact callback such as `https://staging.valvia-echo.se/auth/callback`. Use the authorisation code flow, state, nonce and PKCE. Validate issuer, audience, signature, expiry, nonce and subject on the server. Enrol verified individuals by approved issuer and subject. Enforce roles and revocations on each request. Signing in with an arbitrary Google account never grants access.
- Set an opaque `__Host-` session cookie with Secure, HttpOnly, SameSite=Lax, Path=/ and no Domain attribute. Rotate on sign-in, expire idle sessions, invalidate on logout and role removal. Check Origin and session-bound CSRF tokens on state changes. Use an allowlist for same-host return paths. Strip inbound identity headers at the proxy. Use HTTPS-only private responses, no-store, no public API CORS and minimal logs without tokens, note text or queries.
- Deny unauthenticated direct access to every file, error route and API. Permit only sign-in, callback and a content-free liveness route. Keep review data out of search indexes, static assets, service workers, client persistence and exception telemetry. Use synthetic data only. Disable network paths to production counters and submission endpoints, and remove external reporting and email shortcuts in staging.
- Treat code running inside the candidate as trusted for **review only after engineering review**. Never serve arbitrary fork output in that origin. Keep release approval, role management, CI and publication outside the candidate origin, for example an operator-only control process on the host paired with the protected GitHub environment. Do not put an owner API or deployment token in candidate JS.
- Render notes as text. Limit length and reject unrecognised fields. Restore only whitelisted structural state from the target registry. For older builds keep a read-only history or require a new candidate. Track a candidate token across page and asset loads. On a replacement, stop writes and show a reload prompt. Avoid serving a mixture of two versions.
- Encrypt backups using the hosting team's established tooling. Control file permissions, schedule retention and rehearse a restore. Release state uses a mutable SQLite row and a local event history. Retain a protected external append-only record of authorised transitions with trusted timestamps and receipts for production.

| Proposed review endpoints | Behaviour |
|---|---|
| `GET /_review/current` | Minimal current candidate, queue counts and capabilities |
| `GET /_review/items/{opaqueId}` | Scoped item, version, context and history. Map opaque tokens through the registry. |
| `POST /_review/decisions` | Validated candidate, target, version, action, optional note and impact. Resolve role on server. |
| `POST /_review/findings` | Persist and freeze first, then reconcile scope. Always available to a signed-in reviewer. |
| `GET /_review/queue` | Filtered, paginated exact revision with accessible next-item navigation |

Unauthenticated API requests receive 401. Wrong roles receive 403. Superseded candidates or stale writes receive 409 and a refresh path. Validation failures receive 422. Track an idempotency key and payload digest for retries on the server. A blocked or stale negative report must enter a durable private inbox and hold the release until assessed. Never discard such reports on a version conflict.

## 4. CI and publication • proposed

Use a trusted workflow revision, least privilege and a protected operator service. PR code can supply proposed artifacts only. **No CI result from the browser is acceptable.** Verify repository, workflow identity, ref, commit, run, attempt, expected check name, result, epoch and associated artifact against the registry. Reject skipped checks, unknown checks, missing evidence and mismatched versions. Hold publication on a stale negative report, an unavailable service or an unresolved incident from another release ID. A new database must never reset an active incident.

Run the additional checks using real browsers and fixture-only inputs. Cover the affected clinical reference, Atlas popup and direct method, both FAC phases, panel reset, bounded arrows, fullscreen and overlay timing, a shared algorithm and reset, saved references, search and locked sections. Include a cold and returning offline client on an isolated disposable origin. Any clinical impact needs the SME's independent evidence. For an unrelated change document the impact determination.

Link the owner's final confirmation to the exact approved GitHub run through a trusted operator adapter. A single owner interaction may satisfy both gates **only** if the system can prove which snapshot that decision covered. Until then require both the private decision and the GitHub environment review. Do not use a bare PR merge or a generic “yes” as a substitute.

Serialise the final check with incoming decisions and the authoritative release registry. Verify the active candidate, no pending inbox entries, current owner, expiry, run and artifact identities, tree digest, parity report, expected scope, fresh checks, correct Pages environment and rollback package. Use a bounded one-use deployment claim. If a concern arrives before publication starts, cancel the claim. If an external publish is already in flight, record an incident, prevent competing operations, check the actual live version and begin the authorised rollback process if necessary. A local database transaction cannot undo a remote deploy.

### Reference documentation

- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [OWASP guidance on CSRF](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html)
- [Caddy authorisation proxy](https://caddyserver.com/docs/caddyfile/directives/forward_auth)
- [GitHub deployment review](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/review-deployments)
- [Handling privileged workflows safely](https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target)
