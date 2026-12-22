/**
 * Static redirects for renamed slugs (TS-02.1.3, ADR 0002): every former slug of a visible node redirects its old URL,
 * and the old URLs of its visible descendants, to the current ones. Hidden nodes get no redirect (nothing to show).
 */
import type { Navigation } from './tree';

export interface Redirect {
  /** Old site-relative path, e.g. 'valves/mitral/'. */
  from: string;
  /** Current site-relative path. */
  to: string;
}

export function redirects(navigation: Navigation): Redirect[] {
  const out: Redirect[] = [];
  const currentPaths = new Set(navigation.visibleNodes().map((node) => navigation.urlPath(node.id)));
  const seen = new Map<string, string>();
  const add = (from: string, to: string): void => {
    if (currentPaths.has(from)) throw new Error('redirect would overwrite current topic: ' + from);
    const previous = seen.get(from);
    if (previous !== undefined && previous !== to) throw new Error('conflicting redirect: ' + from);
    if (previous !== undefined) return;
    seen.set(from, to);
    out.push({ from, to });
  };
  const descendants = (id: string): string[] =>
    navigation.visibleChildren(id).flatMap((child) => [child.id, ...descendants(child.id)]);
  for (const node of navigation.visibleNodes()) {
    const current = navigation.urlPath(node.id);
    const parentPath = current.slice(0, current.length - node.slug.length - 1);
    const prefixes = [
      ...(node.formerSlugs ?? []).map((former) => `${parentPath}${former}/`),
      ...(node.formerPaths ?? []),
    ];
    for (const oldPrefix of prefixes) {
      add(oldPrefix, current);
      for (const id of descendants(node.id)) {
        const target = navigation.urlPath(id);
        add(oldPrefix + target.slice(current.length), target);
      }
    }
  }
  return out;
}
