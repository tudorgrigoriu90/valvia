/** Applies the category preference (PO-5) to <html data-category> and wires the header switch. */
import { isCategory, type Category } from '../../core/population/category';
import { CATEGORY_KEY, readAgeGroup, readCategory, writeCategory } from './category';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

let age = readAgeGroup(storage, readCategory(storage));
function apply(category: Category, next = age): void {
  if (next !== age) {
    // Drop answers before revealing a new population, including independent opening panels.
    for (const tree of document.querySelectorAll(
      '[data-parallel-tree], [data-decision-tree]:not([data-dt-embedded="true"])',
    )) {
      tree.dispatchEvent(new Event('dt-reset'));
    }
    for (const whole of document.querySelectorAll<HTMLDetailsElement>('[data-dt-whole]')) whole.open = false;
  }
  age = next;
  document.documentElement.dataset.ageGroup = age;
  document.documentElement.dataset.category = category;
  for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-choice]')) {
    const pressed =
      button.dataset.categoryChoice === category && (category === 'TEE' || category === 'stress' || age === category);
    button.setAttribute('aria-pressed', String(pressed));
  }
  document.dispatchEvent(new Event('valvia:contextchange'));
}

/** Explicit context switch, including the two dimensions when resolving a shared link. */
export function selectContext(category: Category, wantedAge = age): void {
  writeCategory(storage, category, wantedAge);
  apply(category, category === 'adult' || category === 'paediatric' ? category : wantedAge);
}

apply(readCategory(storage));
// Audit 18: "Show Stress echo values" inside the notice of a page opened in another category; keeps the anchor.
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-switch]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.categorySwitch;
    if (!isCategory(choice)) return;
    selectContext(choice);
    const target = window.location.hash === '' ? null : document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView();
    button.closest('[data-age-scope]')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-choice]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.categoryChoice;
    if (!isCategory(choice)) return;
    selectContext(choice);
  });
}

// The previous document may be restored with an old selection and old answers after another page changed age.
window.addEventListener('pageshow', (event) => {
  if (!event.persisted || storage === undefined) return;
  try {
    storage.getItem(CATEGORY_KEY);
    const category = readCategory(storage);
    apply(category, readAgeGroup(storage, category));
  } catch {
    // If storage is blocked, retain only the in-memory context of this restored document.
  }
});
