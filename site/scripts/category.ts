/**
 * Category preference (decision PO-5: Adults, Children, TEE, Stress echo), stored on the device. Replaces the
 * adult/paediatric preference of TS-04.7.1, whose stored choice is still honoured. Every access tolerates blocked
 * storage.
 */
import type { AgeApplicability } from '../../core/population/applicability';
import { isCategory, type Category } from '../../core/population/category';

export const CATEGORY_KEY = 'valvia.category';
export const AGE_KEY = 'valvia.age-group';
export const LEGACY_POPULATION_KEY = 'valvia.population';

export function readCategory(storage: Storage | undefined): Category {
  try {
    const stored = storage?.getItem(CATEGORY_KEY) ?? storage?.getItem(LEGACY_POPULATION_KEY);
    return isCategory(stored) ? stored : 'adult';
  } catch {
    return 'adult';
  }
}

export function readAgeGroup(storage: Storage | undefined, category: Category): Exclude<AgeApplicability, 'both'> {
  if (category === 'adult' || category === 'paediatric') return category;
  try {
    const age = storage?.getItem(AGE_KEY) ?? storage?.getItem(LEGACY_POPULATION_KEY);
    return age === 'adult' || age === 'paediatric' ? age : 'unknown';
  } catch {
    return 'unknown';
  }
}

export function writeCategory(
  storage: Storage | undefined,
  category: Category,
  age = readAgeGroup(storage, category),
): void {
  try {
    storage?.setItem(CATEGORY_KEY, category);
    storage?.setItem(AGE_KEY, category === 'adult' || category === 'paediatric' ? category : age);
  } catch {
    // Storage unavailable: the choice applies to this page view only.
  }
}
