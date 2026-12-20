/** Applies the category preference (PO-5) to <html data-category> and wires the header switch. */
import { isCategory, type Category } from '../../core/population/category';
import { readCategory, writeCategory } from './category';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

function apply(category: Category): void {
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
    writeCategory(storage, choice);
    apply(choice);
    const target = window.location.hash === '' ? null : document.getElementById(window.location.hash.slice(1));
    target?.scrollIntoView();
  });
}
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-category-choice]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.categoryChoice;
    if (!isCategory(choice)) return;
    writeCategory(storage, choice);
    apply(choice);
  });
}
