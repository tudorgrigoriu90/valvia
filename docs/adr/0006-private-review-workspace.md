# 0006. Private owner workspace and independent public artifact check

Proposed on 1 January 2027 for TS-08.9. This record explains the separation of private design review and publication for engineering, operations and the clinical owner.

## Context

The owner needs to compare designs, give feedback and check the actual implementation. A signed-in staging visit already has a verified candidate, a separate provisional review process and a fixed account roster. The public website runs as a static build. A design approval cannot stand in for inspection of that build.

## Options considered

A public application route hidden by hostname would still ship private functionality to public clients. Editing the frozen preview would break candidate verification. Hosting uploaded HTML would allow code controlled by a document to execute in a signed-in context. A second site would require additional access management, hosting and identity integration.

## Decision

Use an optional owner-only gateway route with a closed set of renderers. Keep the candidate immutable. Record prototype events in an independent SQLite database. Read native implementation state one verified page at a time. Leave implementation decisions inside the existing candidate review controls. Reject known private markers in public output before uploading the site, and include the checks in frozen release evidence.

See the [workspace sequence](../under-review-workspace.md), [transaction design](../review-prototype-store.md) and [public artifact checks](../review-isolation.md).

## Consequences

The Account menu works without a candidate rebuild. A private banner shortcut requires a fresh verified candidate. The service fails closed on untrusted bindings, unexpected renderer changes or invalid storage. A formal concern needs an independent resolution process. The build guard adds a defense against accidental inclusion. Workflow control and publication authorization remain separate responsibilities.

## Cost

The pilot reuses the existing host, gateway and identity provider. It adds one private state directory, trusted catalog maintenance, backup work, request load and CI inspection time. Verify memory headroom and restoration before activation. A new interactive renderer needs engineering and testing.

## Exit strategy

Disable the optional workspace wrapper and retain its state privately. Keep native review on its verified candidate and ledger. Remove a future banner shortcut at the next authorized rebuild. Keep the public artifact checks until an independently reviewed replacement is in place.
