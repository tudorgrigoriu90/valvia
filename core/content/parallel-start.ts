/** Opening choices for a parallel algorithm; an exclusive answer never coexists with another. */
export function chooseParallelStart(
  selected: readonly string[],
  target: string,
  checked: boolean,
  exclusive: string,
): string[] {
  if (!checked) return selected.filter((item) => item !== target);
  if (target === exclusive) return [exclusive];
  return [...new Set([...selected.filter((item) => item !== exclusive), target])];
}

/** Stable presentation order only: no combined recommendation or timing is inferred. */
export function rankParallelOutcomes<T extends { outcome: string }>(
  results: readonly T[],
  priority: readonly string[],
): T[] {
  const rank = (outcome: string): number => {
    const found = priority.indexOf(outcome);
    return found < 0 ? priority.length : found;
  };
  return [...results].sort((a, b) => rank(a.outcome) - rank(b.outcome));
}
