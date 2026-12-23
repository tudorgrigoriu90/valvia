/** CH-146: original decorative artwork for one explicitly enabled sibling set. */
export const SUBTOPIC_PILOT_PARENT = 'infective-endocarditis';

// Only developer-controlled SVG geometry is used in the renderer; never interpolate content into the markup.
export const SUBTOPIC_ART: ReadonlyMap<string, string> = new Map([
  [
    'endocarditis-diagnostic-criteria',
    '<rect x="9" y="6" width="30" height="36" rx="4"/><path d="M22 16h10m-10 8h10m-10 8h10M16 16h.1M16 24h.1M16 32h.1"/>',
  ],
  [
    'endocarditis-surgical-thresholds',
    '<path d="m6 33 14-14 9 9-7 7Q15 42 5 41Z"/><path d="m23 22 16-16a3 3 0 0 1 4 4L27 26M11 37l9-9"/>',
  ],
  [
    'endocarditis-tte-tee-indications',
    '<path class="ci-soft" d="M24 7 4 34a32 32 0 0 0 40 0Z"/><path d="M16 24a14 14 0 0 0 16 0M11 30a22 22 0 0 0 26 0"/>',
  ],
]);

/** An incomplete set cannot produce a mixture of illustrated and ordinary cards. */
export function shouldIllustrateSubtopics(
  topics: readonly { id: string }[],
  enabled: boolean,
  crossCategory: boolean,
  art: ReadonlyMap<string, string> = SUBTOPIC_ART,
): boolean {
  return enabled && !crossCategory && topics.length > 0 && topics.every((topic) => art.has(topic.id));
}
