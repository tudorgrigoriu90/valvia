// Fixed local operator layout only; never execute inside GitHub Actions or a host service.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { targetCensus } from '../code/target-census.mjs';
import { baseline } from '../code/build-local.mjs';

const parent = fileURLToPath(new URL('../../../../', import.meta.url));
const root = join(parent, '.valvia-private-preview');
const source = join(parent, 'valvia-review-source');
const output = join(parent, 'Valvia_Target_Census_baseline-5f4f178f.json');
if (
  process.argv.length !== 2 ||
  process.env.CI === 'true' ||
  process.env.GITHUB_ACTIONS === 'true' ||
  existsSync(output)
)
  throw new Error('Use an isolated local workspace and fresh output');
const record = JSON.parse(readFileSync(join(root, 'stage-record.json'), 'utf8'));
const git = (args) => execFileSync('/usr/bin/git', args, { cwd: source, encoding: 'utf8' }).trim();
if (
  record.baseline !== baseline ||
  git(['rev-parse', 'HEAD']) !== baseline ||
  git(['rev-parse', 'HEAD^{tree}']) !== record.sourceTree ||
  git(['status', '--porcelain', '--untracked-files=all'])
)
  throw new Error('Source revision is not exact or clean');
const census = targetCensus({ root: join(root, 'staging-only'), record, source });
writeFileSync(output, JSON.stringify(census, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
process.stdout.write(
  JSON.stringify({
    candidate: census.candidate,
    graph: census.graphDigest,
    counts: census.counts,
    fallback: census.fallback,
    publicationEligible: false,
  }) + '\n',
);
