import artwork from './approved-pictograms.json' with { type: 'json' };

// Preserve the directory-level opt-in and all-or-nothing fallback. Each destination
// owns one reviewed drawing, shared by its card and its page heading.
const drawings = new Map<string, string>();
for (const children of Object.values(artwork.subtopics)) {
  for (const [id, svg] of Object.entries(children)) {
    if (drawings.has(id)) throw new Error('Duplicate topic ' + id);
    drawings.set(id, svg);
  }
}

export const SUBTOPIC_PARENTS: ReadonlySet<string> = new Set(Object.keys(artwork.subtopics));
export const SUBTOPIC_ART: ReadonlyMap<string, string> = drawings;

/** An incomplete set cannot produce a mixture of illustrated and ordinary cards. */
export function shouldIllustrateSubtopics(
  topics: readonly { id: string }[],
  enabled: boolean,
  crossCategory: boolean,
  art: ReadonlyMap<string, string> = SUBTOPIC_ART,
): boolean {
  return enabled && !crossCategory && topics.length > 0 && topics.every((topic) => art.has(topic.id));
}
