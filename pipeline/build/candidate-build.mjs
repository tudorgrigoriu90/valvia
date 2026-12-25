// Test the production pipeline on a pinned sanitized draft projection. No deployable dist, no CI, no push.
import { spawnSync } from 'node:child_process';
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
  throw new Error('Local candidate cannot run in CI');
const env = {
  ...process.env,
  ASTRO_TELEMETRY_DISABLED: '1',
  VALVIA_ATLAS_PRIVATE_PREVIEW: '0',
  VALVIA_DRAFT_RELEASE_REHEARSAL: '0',
  VALVIA_DRAFT_RELEASE_CANDIDATE: '1',
  VALVIA_SITE: 'https://valvia-echo.se',
  VALVIA_BASE: '/',
  VALVIA_GOATCOUNTER: '',
  VALVIA_CF_BEACON_TOKEN: '',
};
function run(args) {
  const child = spawnSync(process.execPath, args, { stdio: 'inherit', env });
  if (child.error) throw child.error;
  if (child.status !== 0) process.exit(child.status ?? 1);
}
run(['--import', 'tsx', 'pipeline/imaging/project-candidate.ts']);
run(['--import', 'tsx', 'pipeline/content/cli.ts']);
run(['--import', 'tsx', 'pipeline/measurements/coverage.ts']);
run(['node_modules/astro/bin/astro.mjs', 'build']);
run(['--import', 'tsx', 'pipeline/redirects/cli.ts']);
run(['--import', 'tsx', 'pipeline/csp/cli.ts']);
run(['--import', 'tsx', 'pipeline/seo/cli.ts']);
run(['node_modules/pagefind/lib/runner/bin.cjs', '--site', '.atlas-release-candidate']);
run(['--import', 'tsx', 'pipeline/pwa/cli.ts']);
run(['--import', 'tsx', 'pipeline/links/cli.ts', '--site']);
