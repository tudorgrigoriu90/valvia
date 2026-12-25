// Explicit local pipeline; no Pages artifacts, public dist, public SEO indexing, telemetry or service-worker activation.
import { spawnSync } from 'node:child_process';
if (process.env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1')
  throw new Error('Rehearsal and production candidate are mutually exclusive');
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
  throw new Error('The local rehearsal must not run in CI');
const env = { ...process.env, ASTRO_TELEMETRY_DISABLED: '1' };
function run(args, flags) {
  const child = spawnSync(process.execPath, args, { stdio: 'inherit', env: { ...env, ...flags } });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
run(['--import', 'tsx', 'pipeline/imaging/project-rehearsal.ts'], {
  VALVIA_ATLAS_PRIVATE_PREVIEW: '1',
  VALVIA_DRAFT_RELEASE_REHEARSAL: '0',
});
run(['node_modules/astro/bin/astro.mjs', 'build'], {
  VALVIA_ATLAS_PRIVATE_PREVIEW: '0',
  VALVIA_DRAFT_RELEASE_REHEARSAL: '1',
});
run(['--import', 'tsx', 'pipeline/csp/cli.ts'], {
  VALVIA_ATLAS_PRIVATE_PREVIEW: '0',
  VALVIA_DRAFT_RELEASE_REHEARSAL: '1',
});

// Local reference search only. Draft pages are data-pagefind-ignore and excluded from the index.
run(['node_modules/pagefind/lib/runner/bin.cjs', '--site', '.atlas-release-rehearsal'], {
  VALVIA_ATLAS_PRIVATE_PREVIEW: '0',
  VALVIA_DRAFT_RELEASE_REHEARSAL: '1',
});
