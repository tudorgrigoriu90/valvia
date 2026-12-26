/** Operator-supplied imports belong in the ignored private staging tree, never arbitrary host paths. */
import { existsSync, lstatSync, mkdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, isAbsolute, relative, resolve, sep } from 'node:path';

function inside(root: string, child: string): boolean {
  const relativePath = relative(root, child);
  return relativePath !== '..' && !relativePath.startsWith('..' + sep) && !isAbsolute(relativePath);
}

function stageRoot(workspace: string): string {
  const root = resolve(realpathSync(workspace), '.valvia-reports');
  if (existsSync(root) && (lstatSync(root).isSymbolicLink() || !statSync(root).isDirectory()))
    throw new Error('Private staging root must be a real directory');
  return root;
}

/** Check lexical containment and every existing ancestor before any directory creation. */
function stagePath(path: string, workspace: string): string {
  const root = stageRoot(workspace);
  const target = resolve(realpathSync(workspace), path);
  if (!inside(root, target)) throw new Error('Path must remain in .valvia-reports');
  let cursor = target;
  while (inside(root, cursor)) {
    // lstat also detects a dangling symbolic link.
    try {
      if (lstatSync(cursor).isSymbolicLink()) throw new Error('Symbolic links are not allowed in private staging');
    } catch (error) {
      if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    if (cursor === root) break;
    cursor = dirname(cursor);
  }
  return target;
}

export function privateInput(path: string, kind: 'file' | 'directory' = 'file', workspace = process.cwd()): string {
  const target = stagePath(path, workspace);
  const real = realpathSync(target);
  const root = stageRoot(workspace);
  const stat = statSync(real);
  if (!inside(root, real) || (kind === 'file' ? !stat.isFile() : !stat.isDirectory()))
    throw new Error('Invalid private staging input');
  return real;
}

export function privateDirectory(path: string, workspace = process.cwd()): string {
  const target = stagePath(path, workspace);
  mkdirSync(target, { recursive: true });
  return privateInput(target, 'directory', workspace);
}

export function privateOutput(path: string, workspace = process.cwd()): string {
  const target = stagePath(path, workspace);
  privateDirectory(dirname(target), workspace);
  // Recheck after creating ancestors.
  const checked = stagePath(target, workspace);
  if (existsSync(checked) && !statSync(checked).isFile()) throw new Error('Invalid private staging output');
  return checked;
}
