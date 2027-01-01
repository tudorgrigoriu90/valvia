# Private prototype decisions

Preserve design decisions and their history independently of clinical review. Written for Valvia maintainers and staging operators. Updated 1 January 2027.

This Linux / Node 24 adapter uses a dedicated SQLite file. The only persisted decisions describe design prototypes. It never writes to the clinical ledger, changes a candidate or publishes anything.

## Operating contract

- Create an absolute, private 0700 directory owned by the service account, outside all public output, static file roots, candidate trees, shared folders and existing review storage. Choose a new database path there. The store creates the 0600 file. Never point it at another database. Keep the directory exclusive to the service. Only root and the service account may control its path. Symlinks and hard-linked files are refused.
- Supply a trusted, server-computed catalog via `new PrototypeStore({filename,items,priorItems})`. Pass exactly one latest descriptor per ID in `items`, with optional `archived: true`. Supply older descriptors of the listed IDs via optional `priorItems`. Each descriptor has a stable lowercase hyphenated ID, a positive revision number and a 64-character lowercase hex digest of the immutable reviewed material and dependencies. First registration may start at any positive revision.
- Existing revision fingerprints cannot change. Rollback to older revisions fails. Archived revisions cannot reopen. Registration is transactional. Validate the entire incoming catalog before constructing the store. Start one service instance against it and stop the former instance before switching catalogs. A changed active set invalidates earlier handles.
- Require the current owner session for every read and write. The handler is responsible for route access, request bounds, origin and CSRF validation, revalidation after the request body arrives and private, uncached responses. Obtain the actor from the verified session. Never use a client-supplied actor. No offline JSON, HTML or payload import is supported.
- `read()` returns current records in catalog order. History runs newest first across all known revisions of each ID. Actor IDs and request keys stay private. Render notes and context strictly as text. `version` counts accepted events on this revision only. A newer revision starts with no positive credit. Any prior change request, rejection or investigation keeps the item blocked. No generic unblock is provided. Close the store on shutdown.

## Transaction rules

Submit only `id, revision, digest, version, key, action, note, context` plus a separately verified owner actor. Keys are unique 20–100 character strings drawn from letters, digits, underscore and hyphen. The note limit is 1,000 UTF-16 units. Context is plain text up to 200 units. Only `approved` permits an empty note. The other actions are `comment`, `changes`, `rejected` and `investigate`.

```mermaid
sequenceDiagram
    actor Owner
    participant Handler
    participant Store
    participant DB as Private SQLite
    Owner->>Handler: Act on current prototype
    Handler->>Handler: Revalidate owner and request
    Handler->>Store: Verified actor and exact payload
    Store->>DB: Begin immediate transaction
    alt Same actor and repeated intent
        DB-->>Store: Existing record
        Store-->>Handler: 200 replayed
    else Conflict, stale version or blocked approval
        Store-->>Handler: 409 with no write
    else Accepted new action
        Store->>DB: Append event and commit
        Store-->>Handler: 200 recorded
    end
    Handler-->>Owner: Refresh current status and history
```

Retry an uncertain submission only with the same actor, key and payload. On HTTP 409 keep the draft, refresh and require explicit reconfirmation before a new intent. Stale prototype concerns are refused without an event. The separate staging review API has different quarantine behavior. An unexpected database error requires an unavailable state and a fresh read. Never report success on error.

## Bounds and recovery

The initial private pilot limits the catalog to 128 current descriptors, 4,096 registered revisions and 4,096 total events. The database is capped at 64 MiB with a two-second SQLite busy timeout. There is no silent history truncation. Monitor capacity, back up during controlled shutdown and plan expansion or archival with the owner before reaching those limits. A capacity refusal requires operator intervention. No writes or review activity should be assumed complete following an error.

Unexpected SQLite sidecars stop startup. Preserve the file and sidecars together for operator-led recovery. Never delete them to bypass the check. Test restoration to a separate private location with the same catalog before hosted use. Prototype notes are plaintext and must contain no patient information or secrets. Confirm retention and access requirements before activation.
