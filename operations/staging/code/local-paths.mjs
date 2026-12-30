// Fixed local operator layout: CLI input can never select a path or executable.
// The fixture is a fresh sibling of the checkout, never a site or host release.
import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve, relative, isAbsolute, sep } from 'node:path';

export const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
export const fixtureRoot = fileURLToPath(new URL('../../../../.valvia-staging-rehearsal', import.meta.url));
export const toolRoot = fileURLToPath(new URL('../../../../valvia-staging-toolchain', import.meta.url));
export const node22 = join(toolRoot, 'package/bin/node');
export const npmCache = join(toolRoot, 'npm-cache');
export const browserBinary = join(toolRoot, 'browser/chromium');
// Use UTF-16 code-unit ordering explicitly, not locale-dependent order, to preserve existing manifest and approval digests.
export const compareCanonical = (a, b) => (a > b ? 1 : Number(a < b) * -1);

export function inside(root, target) {
  const part = relative(resolve(root), resolve(target));
  return part !== '' && !isAbsolute(part) && part !== '..' && !part.startsWith('..' + sep);
}
export function regularFile(root, relativePath) {
  if (
    typeof relativePath !== 'string' ||
    relativePath.includes('\\') ||
    relativePath.startsWith('/') ||
    relativePath.split('/').some((s) => !s || s === '.' || s === '..')
  )
    throw new Error('Invalid artifact-relative path');
  const path = join(root, relativePath);
  const base = realpathSync(root);
  if (!inside(base, realpathSync(path))) throw new Error('File outside artifact');
  let current = root;
  for (const part of relativePath.split('/')) {
    current = join(current, part);
    if (lstatSync(current).isSymbolicLink()) throw new Error('Linked artifact entry');
  }
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error('Nonregular artifact entry');
  return path;
}
export function requireFixture() {
  if (!existsSync(fixtureRoot) || lstatSync(fixtureRoot).isSymbolicLink())
    throw new Error('Run fixed local build first');
  return fixtureRoot;
}
export function chromiumExecutable() {
  if (!existsSync(browserBinary)) return undefined;
  return regularFile(toolRoot, 'browser/chromium');
}
