# Valvia • Staging and release control

**Engineering handoff 1.0 + local integration · 30 December 2026**

See [phase-one integration and reproduced checks](docs/local-integration.md) for the actual Valvia build adapter and the verified local rehearsal. No live setup or publishing permissions are enabled.

Start with one case. A spelling correction is ready to publish when a reviewer spots a defect in the shared Atlas viewer. This package rehearses that sequence, including the moment the original release loses clearance. The public website stays on its last good version throughout.

## What Dot can run today

Use a separate working directory and Node 24 on Linux. Install the parent repository lockfile dependencies for the integrated report formatter and site adapter. No DNS, access tokens, network, or production build is needed for the miniature exercise. Keep the existing website runtime unchanged.

```sh
node --test tests/*.test.mjs
node examples/rehearsal.mjs
```

The second command produces the same synthetic trace as `examples/rehearsal-output.json`. The approval, release policy, SQLite, miniature build inspection and file hashing run locally. CI, people, Google identity, real clinical review and deployments are simulated or absent. No command in this package publishes anything.

| Start here | Use |
|---|---|
| [Architecture](docs/architecture.md) | Decisions, review experience, boundaries, integration order and acceptance cases |
| [Repository migration](docs/migration.md) | Actual Valvia workflow, staging build changes, owner gate and rollback |
| [Service contract](docs/integration.md) | Release state, trusted inputs, API, concurrency, staging access and evidence |
| [Ledger](docs/ledger.md) | Review history, dependency mapping, carry-over and invalidation |
| [Stage preflight](docs/build-checks.md) | Generated HTML constraints and checks that still require a browser |
| Offline walkthrough (generate with `node examples/report.mjs > ../../../Valvia_Release_Rehearsal.html`) | Read the eight states of the spelling correction on a phone or desktop |

## What has been implemented

- `code/desk.mjs` coordinates item decisions and release state in a single SQLite transaction. One database represents one release through all its candidate revisions.
- `code/ledger.mjs` keeps per-item history and invalidates decisions when the underlying content or a dependency changes.
- `code/release.mjs` applies escalating test requirements, blocks unresolved issues, rejects old proof and checks the owner's exact decision.
- `code/manifest.mjs` fingerprints semantic payloads and inventories frozen file trees. `code/inspect-stage.mjs` checks a generated staging directory before upload.
- `tests/` contains executable positive and negative cases. `examples/` contains only synthetic data.

## First integration task

Completed in a local-only branch: dry-run build adapter for an existing Reference → Atlas route and a synthetic nonclinical About edit. See the integration report for reproduction and results. Verify every current path to Pages before enabling any real staging or production workflow. A green rehearsal is never a release authorisation.

**Remaining engineering work** includes generating real review manifests, building the staging shell and authenticated dashboard, connecting trusted CI evidence, implementing a private release registry and publisher, applying GitHub protections, configuring the UpCloud host, Google access and DNS, and doing the live-equivalent rollback and isolation drill. No workflow, branch rule, account, DNS record, hosted service or production file was changed to produce this package.

The original engineer ZIP includes SHA256SUMS; these were checked before integration. Its separately versioned original output is retained as the intake artifact; this source copy is formatted and integrated for Valvia.
