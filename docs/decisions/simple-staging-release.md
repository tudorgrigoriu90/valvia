# Valvia: a simple staging and release workflow

Scope: private experimentation is fast and independent of public publishing. The more elaborate proposal remains in draft PR #80 for reference and is not required for operation.

## Everyday work

1. Dot builds and updates the private staging candidate. Ovi can explore, break, comment on or reject it; none of this touches public Valvia. No GitHub pull request or Tudor approval is required to preview a private candidate. Keep credentials, private artwork, review notes and the workspace out of public artifacts.
2. Once Ovi wants a change released, submit a regular PR. All four existing required status checks must pass. No mandatory independent human PR approval for routine work; Ovi and Tudor coordinate major architectural or security changes as they already do. This is a proposed settings change, not currently applied.
3. Merge only through the protected branch rule. The current-main CI separately builds the public site, tests it and seals the exact isolated Pages artifact. GitHub then pauses the only deployment job at `github-pages`. Ovi approves that exact run once, or leaves it unpublished. After approval, the job verifies that its revision is still protected current main and deploys the artifact from that run, without rebuilding. A failed gate leaves the existing public site online.

```mermaid
flowchart LR
  A[Experiment privately] --> B[Ovi reviews candidate]
  B --> C[PR with automated checks]
  C --> D[Protected main merge]
  D --> E[Fresh public build and tests]
  E --> F{Ovi approves publication?}
  F -->|Yes| G[Publish exact artifact]
  F -->|No| H[Public site unchanged]
```

For a failed CI attempt, start a new main CI run when ready; the workflow never publishes a rerun of an existing attempt. Do not approve any legacy request from the old workflow. New main revisions cancel obsolete CI; the publication job checks main again after the owner approves. No staging files or database are transported to public Pages. Private prototype approval is not publication approval.

## One-time administrator changes

The existing rule is Active and covers `main`. Keep PR-required, all four current status checks, strict up-to-date requirement, no direct pushes, force pushes or deletion, and no bypass. Set required approving reviews to zero and unset last-push approval, stale approval dismissal and extra unattributed approval. No mandatory code-owner approval. Existing discussion-thread resolution may remain.

In `github-pages`, keep `ovidiu40k` as sole required reviewer, administrator bypass off and exact main branch. Disable only Prevent self-review: Ovi may initiate a routine CI run or merge and then explicitly approve its deployment. Do not change DNS, Pages source, other environments, deployment permissions or account ownership. The native owner-approval job is the sole publication gate. No new GitHub App or independent publisher service.

Before merging this draft: verify the two settings changes, fresh green PR, exact main, no waiting legacy deployment. Merge only after Ovi authorizes source cutover; do not approve any public deployment until Ovi explicitly wants that release. A first actual publication is not part of this source-only draft. A manual fresh CI run on main supports retry without treating a repeat approval as permission.

## Private stage operation

Keep the current UpCloud Google-authenticated Under Review workspace and native review database; source-only workflow changes do not replace the live stage, review history, privacy protection or public Insights service. Private candidate updates remain independent of main. Use the existing verified staging candidate rotation and rollback tooling, while simplifying the operator handoff to one named command/one candidate. The existing SSH passphrase remains on Ovi's computer; a narrow stage-only deploy identity is a separate optional convenience, not needed to use staging, never a production credential. No actual account or key has been created.
