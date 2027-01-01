// Fixed local operator layout; builds a new unpublishable candidate rather
// than changing the hosted browse-only baseline or its existing artifact.
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { repoRoot, node22 } from '../code/local-paths.mjs';
import { buildPrivateReview, baseline } from '../code/build-local.mjs';
import { targetCensus } from '../code/target-census.mjs';

if (process.argv.length !== 2) throw new Error('Use fixed private review preview workspace');
const root = fileURLToPath(new URL('../../../../.valvia-private-review-preview', import.meta.url));
const source = join(repoRoot, '../valvia-review-source');
const git = (args) => execFileSync('/usr/bin/git', args, { cwd: source, encoding: 'utf8' }).trim();
if (git(['rev-parse', 'HEAD']) !== baseline || git(['status', '--porcelain'])) throw new Error('Wrong or dirty source');
const npmCache = join(repoRoot, '../valvia-npm-cache');
const build = buildPrivateReview({ repo: repoRoot, root, node22, npmCache });
const record = JSON.parse(readFileSync(join(root, 'stage-record.json'), 'utf8'));
if (record.sourceTree !== git(['rev-parse', 'HEAD^{tree}']) || record.provisionalReview !== true)
  throw new Error('Candidate source mismatch');
const census = targetCensus({ root: join(root, 'staging-only'), record, source });
const censusText = JSON.stringify(census);
writeFileSync(join(root, 'target-census.json'), censusText, { flag: 'wx', mode: 0o600 });
const binding = {
  candidate: census.candidate,
  stage: census.stage,
  revision: census.revision,
  sourceTree: census.sourceTree,
  graph: census.graphDigest,
  censusSha256: createHash('sha256').update(censusText).digest('hex'),
};
writeFileSync(join(root, 'review-binding.json'), JSON.stringify(binding), { flag: 'wx', mode: 0o600 });
process.stdout.write(JSON.stringify({ build, graph: census.graphDigest, targets: census.targets.length }) + '\n');
