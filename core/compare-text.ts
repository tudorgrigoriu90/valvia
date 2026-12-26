/** Explicit UTF-16 code-unit ordering, identical to default string sort.
 * Review digests, generated artifacts and route IDs must not depend on host locale. */
export function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}
