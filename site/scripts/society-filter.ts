/** Society preference, plus an explicitly requested, page-local context for shared section links. */
import { readSociety, SOCIETY_KEY, writeSociety, type SocietyFilter } from './society';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();

let saved = readSociety(storage);
let current = saved;

function apply(value: SocietyFilter): void {
  current = value;
  document.documentElement.dataset.society = value;
  for (const button of document.querySelectorAll<HTMLButtonElement>('.society-filter [data-society-choice]')) {
    button.setAttribute('aria-pressed', String(button.dataset.societyChoice === value));
  }
  document.dispatchEvent(new Event('valvia:contextchange'));
}

export function societyContext(): { saved: SocietyFilter; current: SocietyFilter } {
  return { saved, current };
}

export function showSocietyTemporarily(value: SocietyFilter): void {
  apply(value);
}

export function restoreSociety(): void {
  apply(saved);
}

apply(saved);
for (const button of document.querySelectorAll<HTMLButtonElement>('[data-society-choice]')) {
  button.addEventListener('click', () => {
    const choice = button.dataset.societyChoice;
    saved = choice === 'esc' || choice === 'ase' ? choice : 'all';
    writeSociety(storage, saved);
    apply(saved);
  });
}

window.addEventListener('pageshow', (event) => {
  if (!event.persisted || storage === undefined) return;
  try {
    storage.getItem(SOCIETY_KEY);
    const next = readSociety(storage);
    if (next !== saved) {
      saved = next;
      apply(saved);
    }
  } catch {
    // In-memory choice remains valid for this page view when persistence is unavailable.
  }
});
