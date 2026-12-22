/** Clinical age applicability is independent of the category's modality/society selection. */
import type { LoadedBlock, LoadedTopic } from '../content/types';
import { loadedValuesOf } from '../content/walk';

export type AgeGroup = 'adult' | 'paediatric';
export type AgeApplicability = AgeGroup | 'both' | 'unknown';

/** Missing applicability on a mixed-age prose/algorithm block must fail closed, not inherit "both". */
export function blockAgeApplicability(topic: Pick<LoadedTopic, 'population'>, block: LoadedBlock): AgeApplicability {
  if (block.ageApplicability !== undefined) return block.ageApplicability;
  if (topic.population !== 'both') return topic.population;
  if (block.type === 'grading-table' || block.type === 'normal-range-table' || block.type === 'threshold-list') {
    return ageApplicabilityOf(loadedValuesOf(block, 0).map(({ value }) => value.population.ageGroup));
  }
  return 'unknown';
}

export function ageApplicabilityOf(ages: Iterable<AgeGroup>): AgeApplicability {
  const present = new Set(ages);
  return present.has('adult')
    ? present.has('paediatric')
      ? 'both'
      : 'adult'
    : present.has('paediatric')
      ? 'paediatric'
      : 'unknown';
}
