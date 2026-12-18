/** Preview line of a category card (CH-110): the first three subtopic titles, then an ellipsis if there are more. */
export function previewTitles(titles: readonly string[], shown = 3): string {
  const head = titles.slice(0, shown).join(' · ');
  return titles.length > shown ? `${head} …` : head;
}
