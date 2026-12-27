/** Operator-supplied imports belong in the ignored private staging tree, never arbitrary host paths. */
import { existsSync, lstatSync, mkdirSync, realpathSync, readdirSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';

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

function pathParts(path: string, workspace: string): { root: string; parts: string[] } {
  const root = stageRoot(workspace);
  const target = resolve(realpathSync(workspace), path);
  if (!inside(root, target)) throw new Error('Path must remain in .valvia-reports');
  const parts = relative(root, target).split(sep).filter(Boolean);
  if (parts.some((part) => part !== basename(part) || part === '..' || part === '.'))
    throw new Error('Invalid staging path component');
  return { root, parts };
}

/** Select existing files using the directory entries themselves, never an arbitrary caller path. */
export function privateInput(path: string, kind: 'file' | 'directory' = 'file', workspace = process.cwd()): string {
  const { root, parts } = pathParts(path, workspace);
  let current = root;
  if (!existsSync(root)) throw new Error('Missing private staging root');
  for (const [index, part] of parts.entries()) {
    const entry = readdirSync(current, { withFileTypes: true }).find((candidate) => candidate.name === part);
    if (!entry || entry.isSymbolicLink()) throw new Error('Missing input or symbolic link in private staging');
    const directory = index < parts.length - 1 || kind === 'directory';
    if (directory ? !entry.isDirectory() : !entry.isFile()) throw new Error('Invalid private staging input');
    current = join(current, entry.name);
  }
  if (!parts.length && kind !== 'directory') throw new Error('Invalid private staging input');
  return current;
}

/** Check all existing ancestors, including dangling links, before creating any output. */
function stagePath(path: string, workspace: string): string {
  const { root, parts } = pathParts(path, workspace);
  let cursor = root;
  for (const segment of parts) {
    const name = basename(segment);
    if (existsSync(cursor)) {
      const entry = readdirSync(cursor, { withFileTypes: true }).find((candidate) => candidate.name === name);
      if (entry?.isSymbolicLink()) throw new Error('Symbolic links are not allowed in private staging');
    }
    cursor = join(cursor, name);
  }
  return cursor;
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
