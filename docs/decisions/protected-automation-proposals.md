# Protected-main automation proposals (draft, not activated)

Existing content audit and weekly source-watch jobs commit directly to main.
The repository's prepared rule `31028704` will forbid that. This candidate
converts the writes to ordinary, independently reviewed pull requests. It
does not enable the rule, merge anything, or authorize a Pages release.

- Only the exact watcher state file or audit changelog can be committed.
- Deterministic branch names identify the base watcher revision or merged
  content PR. An existing branch is reused only when its exact tree and
  parent match. Conflicting work stops; nothing is force-pushed, merged,
  self-approved, or pushed to main.
- A watcher run checks for an outstanding same-repository watcher PR first.
  It retains the existing protected baseline while approval is pending.
  The candidate body contains stable hashed PMID/DOI/URL keys. Each retry
  checks all existing bot-authored issues, open or closed, before creating
  any new notices. Labels and titles alone are not identities. If prior
  bot records disagree, stop for review. Unknown write outcome is not
  automatically retried in that run.
- Existing legacy issues do not contain the new markers. Before deploying
  this change, reconcile the last legacy watcher run's issues and recorded
  state, especially if its state push failed. Never infer that a missing
  marker proves a legacy issue is absent.
- Existing audit rendering remains idempotent by content PR number.
  Multiple pending audit proposals can conflict; resolve against current
  main by normal review, not replacement or bypass.
- Renovate automerge is disabled for this cutover. The same required
  checks and independent review apply to all proposals.

```mermaid
sequenceDiagram
    participant Bot as Trusted automation
    participant M as Protected main
    participant I as Candidate issues
    participant B as Proposal branch
    participant R as Independent reviewer
    Bot->>M: Read exact current baseline
    Bot->>B: Check pending watcher proposal
    alt pending proposal
        Bot-->>Bot: Retain baseline; wait for review
    else new proposal
        Bot->>I: Reconcile stable keys with bot-authored issues
        Bot->>I: Create missing issues only
        Bot->>B: Non-force push exact narrow change
        Bot->>R: Open or reuse reviewed PR
        R->>M: Merge only after required checks and independent review
    end
    Note over M,R: No Pages publication from this path
```

## Remaining platform checks

This code is a local migration draft, not proof of GitHub write permissions.
Test it on a separate synthetic repository: native branch rules enforced,
GitHub Actions PR creation allowed, bot-created PR verification jobs
actually run (or a human approves their run without bypass), no direct
main push, no duplicate issue after failed PR creation, no lost audit row.
Check repository Actions policy and fork-trigger permissions individually;
do not change them or grant a broad token or bypass by default. Confirm
no pending legacy deployment can publish during cutover. The existing
protected publisher integration and final owner approval remain separate.

## Required staging check coverage

The `staging-verification` job runs on every pull request, including a newly
named branch and a narrow automation proposal. It uses no branch-name allowlist
or path skip; a skipped job is not evidence that tests passed. Before dependencies
are installed, verify that checkout HEAD is exactly the event's PR test-merge
SHA and that its parent commits match the recorded base and head. A required
strict/up-to-date branch rule and independent review remain necessary to prevent
an old test merge from authorizing a newer revision. Rehearse a failing fixture,
a bot-created proposal (including separate workflow-start approval if required),
and a fresh test merge after the base changes. Publication remains prohibited
during all PR checks.
