/** Applies the category preference (PO-5) to <html data-category> and wires the header switch. */
import { isCategory, type Category } from '../../core/population/category';
import { readAgeGroup, readCategory, writeCategory } from './category';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

let age = readAgeGroup(storage, readCategory(storage));
function apply(category: Category): void {
  const next = category === 'adult' || category === 'paediatric' ? category : age;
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
    button.setAttribute('aria-pressed', String(button.dataset.categoryChoice === category));
  }
}

apply(readCategory(storage));
// Audit 18: "Show Stress echo values" inside the notice of a page opened in another category; keeps the anchor.
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-switch]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.categorySwitch;
    if (!isCategory(choice)) return;
    writeCategory(storage, choice, age);
    apply(choice);
    const target = window.location.hash === '' ? null : document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView();
    button.closest('[data-age-scope]')?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true });
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-choice]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.categoryChoice;
    if (!isCategory(choice)) return;
    writeCategory(storage, choice, age);
    apply(choice);
  });
}
