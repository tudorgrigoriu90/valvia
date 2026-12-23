export const SAVED_KEY = 'valvia.saved';
export interface SavedLink {
  id: string;
  anchor?: string;
}
const ID = /^(topic|model):[a-z0-9-]+$/;
const ANCHOR = /^[a-z0-9-]+$/;
export function isSavedLink(value: unknown): value is SavedLink {
  if (typeof value !== 'object' || value === null) return false;
  const { id, anchor } = value as Record<string, unknown>;
  return (
    typeof id === 'string' &&
    ID.test(id) &&
    (anchor === undefined || (id.startsWith('topic:') && typeof anchor === 'string' && ANCHOR.test(anchor)))
  );
}
export function readSaved(storage: Storage | undefined): SavedLink[] {
  try {
    const parsed: unknown = JSON.parse(storage?.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(parsed)
      ? parsed
          .filter(isSavedLink)
          .slice(0, 100)
          .map(({ id, anchor }) => (anchor === undefined ? { id } : { id, anchor }))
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
  return a.id === b.id && a.anchor === b.anchor;
}
export interface SavedDestination {
  id: string;
  title: string;
  path: string;
  sections: Record<string, string>;
}
export function resolveSaved(
  link: SavedLink,
  destinations: readonly SavedDestination[],
): { path: string; title: string; outdated: boolean } | undefined {
  const dest = destinations.find((item) => item.id === link.id);
  if (!dest || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*\/$/.test(dest.path)) return undefined;
  const section = link.anchor === undefined ? undefined : dest.sections[link.anchor];
  return {
    path: dest.path + (section && link.anchor ? '#' + link.anchor : ''),
    title: dest.title + (section ? ' · ' + section : ''),
    outdated: link.anchor !== undefined && section === undefined,
  };
}
