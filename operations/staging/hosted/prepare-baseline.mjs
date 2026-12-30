// Build the actual current baseline privately, without synthetic content or permission to release.
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { repoRoot, node22 } from '../code/local-paths.mjs';
import { buildPrivatePreview } from '../code/build-local.mjs';

if (process.argv.length !== 2) throw new Error('Use fixed isolated baseline workspace');
const root = fileURLToPath(new URL('../../../../.valvia-private-preview', import.meta.url));
const npmCache = join(repoRoot, '../valvia-npm-cache');
process.stdout.write(JSON.stringify(buildPrivatePreview({ repo: repoRoot, root, node22, npmCache })) + '\n');
