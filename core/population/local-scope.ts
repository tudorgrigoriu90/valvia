import type { LoadedBlock, LoadedTopic } from '../content/types';
import { loadedValuesOf } from '../content/walk';
import { blockAgeApplicability, type AgeApplicability, type AgeGroup } from './applicability';

/** Existing, explicitly modelled adult/paediatric value sets within one clinical block.
 * A topic with unrelated sections of different ages is not a pair. New candidates require
 * a review of the actual data and an explicit registry entry, not a heuristic.
 */
const PAIRS = new Set([
  'atrial-septal-defect/rims',
  'atrial-septal-defect/small-asd',
  'patent-foramen-ovale/asa',
  'repaired-tetralogy-of-fallot/cmr-surveillance',
  'repaired-tetralogy-of-fallot/rvot-obstruction',
  'repaired-tetralogy-of-fallot/severe-pr',
  'rheumatic-heart-disease-criteria/carditis',
  'rheumatic-heart-disease-criteria/pathological-mr',
  'transposition/after-arterial-switch',
  'transposition/systemic-rv',
]);

export function localPair(topic: Pick<LoadedTopic, 'id' | 'population'>, block: LoadedBlock): boolean {
  if (!PAIRS.has(topic.id + '/' + block.id)) return false;
  const values = loadedValuesOf(block, 0).map(({ value }) => value);
  const scopes = new Map<string, Set<AgeGroup>>();
  for (const value of values) {
    // Match parameter and acquisition technique, not the numerical value or prose.
    const key = JSON.stringify([value.parameter, value.context, value.technique, value.modality]);
    const ages = scopes.get(key) ?? new Set<AgeGroup>();
    ages.add(value.population.ageGroup);
    scopes.set(key, ages);
  }
  if (
    blockAgeApplicability(topic, block) !== 'both' ||
    scopes.size === 0 ||
    [...scopes.values()].some((ages) => ages.size !== 2)
  )
    throw new Error('Review changed local age pairing: ' + topic.id + '/' + block.id);
  return true;
}

export function scopeLabel(scope: AgeApplicability): string {
  return {
    adult: 'Adults',
    paediatric: 'Paediatric',
    both: 'Adults and children',
    unknown: 'Applicability not established',
  }[scope];
}

export function scopeAge(value: string | null | undefined): AgeGroup | undefined {
  return value === 'adult' || value === 'paediatric' ? value : undefined;
}
