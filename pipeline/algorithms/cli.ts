/** `npm run gen:algorithm-paths`: writes the pathway inventory for clinical review. */
import { writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadContent } from '../../core/content/loader';
import { ALGORITHM_PATHS_FILE, algorithmPathsReport } from './paths';

const root = resolve(import.meta.dirname, '../..');
writeFileSync(join(root, ALGORITHM_PATHS_FILE), algorithmPathsReport(loadContent(root).bundle));
process.stdout.write(`wrote ${ALGORITHM_PATHS_FILE}\n`);
