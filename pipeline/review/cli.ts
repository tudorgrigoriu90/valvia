import { gitExecutable } from '../paths/git';
/** Read-only inventory of potentially reviewable units; never marks a unit reviewed. */
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { hasErrors, loadContent } from '../../core/content/loader';
import { inventory } from './inventory';
const root = resolve(import.meta.dirname, '../..');
const { bundle, problems } = loadContent(root);
if (hasErrors(problems)) throw new Error('Content must validate before inventory');
const revision = execFileSync(gitExecutable, ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim();
const rows = inventory(bundle, revision);
process.stdout.write(
  JSON.stringify(
    { revision, mode: 'dry-run-no-approval-input', eligibleCount: rows.filter((row) => row.eligible).length, rows },
    null,
    2,
  ) + '\n',
);
