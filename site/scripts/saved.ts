import type { AgeGroup } from '../../core/population/applicability';
import { scopeAge } from '../../core/population/local-scope';
export const SAVED_KEY = 'valvia.saved';
export interface SavedLink {
  id: string;
  anchor?: string;
  age?: AgeGroup;
}
const ID = /^(topic|model):[a-z0-9-]+$/;
const ANCHOR = /^[a-z0-9-]+$/;
export function isSavedLink(value: unknown): value is SavedLink {
  if (typeof value !== 'object' || value === null) return false;
  const { id, anchor, age } = value as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    ID.test(id) &&
    (anchor === undefined || (id.startsWith('topic:') && typeof anchor === 'string' && ANCHOR.test(anchor))) &&
    (age === undefined ||
      (typeof anchor === 'string' && id.startsWith('topic:') && typeof age === 'string' && scopeAge(age) !== undefined))
  );
}
export function readSaved(storage: Storage | undefined): SavedLink[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed
          .filter(isSavedLink)
          .slice(0, 100)
          .map(({ id, anchor, age }) =>
            anchor === undefined ? { id } : age === undefined ? { id, anchor } : { id, anchor, age },
          )
      : [];
  } catch {
    return [];
  }
}
export function writeSaved(storage: Storage | undefined, list: SavedLink[]): boolean {
  if (!storage) return false;
  try {
    storage.setItem(SAVED_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}
export function savedEqual(a: SavedLink, b: SavedLink): boolean {
  return a.id === b.id && a.anchor === b.anchor && a.age === b.age;
}
export interface SavedDestination {
  id: string;
  title: string;
  path: string;
  sections: Record<string, string>;
  paired?: string[];
}
export function resolveSaved(
  link: SavedLink,
  destinations: readonly SavedDestination[],
): { path: string; title: string; outdated: boolean } | undefined {
  const dest = destinations.find((item) => item.id === link.id);
  if (!dest || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(dest.path)) return undefined;
  if (
    ((link.id === 'topic:transposition' && link.anchor === 'systemic-rv') ||
      (link.id === 'topic:patent-foramen-ovale' && link.anchor === 'asa')) &&
    link.age
  ) {
    return {
      path: dest.path + '?section=' + link.anchor + '&age=' + link.age + '#' + link.anchor,
      title: dest.title + ' · Withdrawn evidence · ' + (link.age === 'adult' ? 'Adults' : 'Paediatric'),
      outdated: false,
    };
  }
  const section = link.anchor === undefined ? undefined : dest.sections[link.anchor];
  if (link.age !== undefined && (!link.anchor || !section || !dest.paired?.includes(link.anchor))) return undefined;
  const scope = link.age && link.anchor ? '?section=' + link.anchor + '&age=' + link.age : '';
  return {
    path: dest.path + scope + (section && link.anchor ? '#' + link.anchor : ''),
    title:
      dest.title +
      (section ? ' · ' + section : '') +
      (link.age ? (link.age === 'adult' ? ' · Adults' : ' · Paediatric') : ''),
    outdated: link.anchor !== undefined && section === undefined,
  };
}
