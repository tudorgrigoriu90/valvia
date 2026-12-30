# Handoff verification

**30 December 2026 · Node 24.24.0 · Linux, case-sensitive filesystem**

The local suite contains 60 passing tests. Run `node --test tests/*.test.mjs` from the extracted package. Run `node examples/rehearsal.mjs` to see the eight-state trace, or generate the standalone walkthrough with `node examples/report.mjs > ../../../Valvia_Release_Rehearsal.html`. The trace uses a fictional Atlas defect.

| Tested locally | What was verified |
|---|---|
| Escalation | A serious issue after approval, delayed negative reports, failing broader checks, risk-labelled notes and repeated failures all block the old decision. Additional builds cannot lower the release's regression requirements. |
| Review ledger | File-backed reopening, two connections with stale writes, prevention of approval after an unacknowledged issue, review history, independent confirmation and atomic rollback of an invalid change. |
| Review dependencies | Retention of unrelated decisions, downstream invalidation, missing, duplicate and cyclical items, required scope and superseded candidates. |
| Build checks | Synthetic file trees, malformed banners, invalid staging origins, offline and analytics markers, redirects, file replacement, changed illustration bytes and manifest mismatch. See the separate build notes for older snapshot controls. |
| Owner action | Old snapshots rejected even within the same test round, changed evidence or notes invalidate clearance, withdrawal holds publication and a fresh owner decision is required. |
| Walkthrough | Reproducible report, eight static sections, no external resources, in-process control simulation with both viewport branches, previous step, jump and explicit restart. |

**Still to verify** — The local browser launcher lacked its Chromium executable. Visual rendering, assistive technology and real mobile interactions remain unchecked. The HTML includes all steps in source order for readers with scripts disabled. Inspect the walkthrough on mobile and desktop. No GitHub Actions run, cloud authentication, production build of current main, live deployment, rollback, clinic review or actual reviewer login has been performed by this package.

The named pipeline jobs in the demonstration are example receipts. For production require authenticated proof from the actual workflow and complete [the integration checks](integration.md) and [the migration drills](migration.md).
