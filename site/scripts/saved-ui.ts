import { scopeAge } from '../../core/population/local-scope';
import { withBase } from '../../core/site/base-path';
import {
  SAVED_KEY,
  isSavedLink,
  readSaved,
  resolveSaved,
  savedEqual,
  writeSaved,
  type SavedDestination,
  type SavedLink,
} from './saved';

const storage = (() => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
})();
let saved = readSaved(storage);
const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-save-id]')];
const section = document.querySelector<HTMLElement>('[data-saved-links]');
const list = section?.querySelector('ol');
const status = section?.querySelector<HTMLElement>('[data-saved-status]');
let destinations: SavedDestination[] | undefined;
const toggle = section?.querySelector<HTMLButtonElement>('[data-saved-more]');
const filter = section?.querySelector<HTMLInputElement>('[data-saved-filter]');
const clear = section?.querySelector<HTMLButtonElement>('[data-saved-clear]');
const confirmation = section?.querySelector<HTMLElement>('[data-saved-confirm]');
const cancel = confirmation?.querySelector<HTMLButtonElement>('[data-saved-cancel]');
const confirm = confirmation?.querySelector<HTMLButtonElement>('[data-saved-confirm-clear]');
const confirmText = confirmation?.querySelector<HTMLElement>('[data-saved-confirm-text]');
let confirming: SavedLink[] | undefined;
const managementPage = section?.hasAttribute('data-saved-page') === true;
let expanded = toggle === null || toggle === undefined || location.hash === '#saved-heading';
const titleFor = (button: HTMLButtonElement): string =>
  button.dataset.saveTitle ?? button.dataset.saveLabel ?? 'reference';
function refresh(): void {
  saved = readSaved(storage);
  syncButtons();
}

// The lock serializes simultaneous writers across tabs when supported. In browsers without
// Web Locks each operation still rereads current storage immediately before applying its identity-based change.
function mutate(message: HTMLElement | null, operation: () => void): void {
  if ('locks' in navigator) {
    void navigator.locks
      .request(SAVED_KEY, () => {
        operation();
      })
      .catch(() => {
        if (message) message.textContent = 'Could not save: device storage is unavailable.';
      });
  } else operation();
}

const itemFor = (button: HTMLButtonElement): SavedLink => {
  const id = button.dataset.saveId ?? '';
  const anchor = button.dataset.saveAnchor;
  const age = scopeAge(button.closest<HTMLElement>('[data-local-age-group]')?.dataset.localAge);
  return anchor === undefined || anchor === '' ? { id } : age ? { id, anchor, age } : { id, anchor };
};
function syncButtons(): void {
  for (const button of buttons) {
    const selected = saved.some((entry) => savedEqual(entry, itemFor(button)));
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = selected
      ? 'Remove saved ' + (button.dataset.saveLabel ?? 'link')
      : 'Save ' + (button.dataset.saveLabel ?? 'link');
    const age = itemFor(button).age;
    button.setAttribute(
      'aria-label',
      button.textContent + ': ' + titleFor(button) + (age ? (age === 'adult' ? ' · Adults' : ' · Paediatric') : ''),
    );
    button.hidden = false;
  }
}
function update(next: SavedLink[], message: HTMLElement | null): boolean {
  if (!writeSaved(storage, next)) {
    if (message) message.textContent = 'Could not save: device storage is unavailable.';
    return false;
  }
  saved = next;
  syncButtons();
  return true;
}
for (const button of buttons) {
  button.addEventListener('click', () => {
    const entry = itemFor(button);
    if (!isSavedLink(entry)) return;
    const message = button.parentElement?.querySelector<HTMLElement>('[data-save-status]') ?? null;
    const removing = button.getAttribute('aria-pressed') === 'true';
    mutate(message, () => {
      refresh();
      const exists = saved.some((item) => savedEqual(item, entry));
      if (!removing && !exists && saved.length >= 100) {
        if (message) message.textContent = 'Remove a saved link before adding another.';
        return;
      }
      if (
        update(
          removing ? saved.filter((item) => !savedEqual(item, entry)) : exists ? saved : [...saved, entry],
          message,
        )
      ) {
        if (message)
          message.textContent = titleFor(button) + (removing ? ' removed from saved links.' : ' saved on this device.');
        render();
      }
    });
  });
}
syncButtons();
document.addEventListener('valvia:contextchange', syncButtons);
const base = document.documentElement.dataset.base ?? '/';
function render(focusIndex?: number, focusAction?: string): void {
  if (!section || !list || !status) return;
  section.hidden = !managementPage && saved.length === 0 && location.hash !== '#saved-heading';
  if (saved.length === 0 && !section.hidden) status.textContent = 'No saved references on this device.';
  list.replaceChildren();
  if (toggle) {
    toggle.hidden = saved.length === 0;
    toggle.textContent = expanded ? 'Show fewer saved' : 'View all saved (' + String(saved.length) + ')';
    toggle.setAttribute('aria-expanded', String(expanded));
  }
  if (filter) filter.hidden = !expanded || saved.length === 0;
  if (clear) clear.hidden = !expanded || saved.length === 0;
  if (saved.length === 0) return;
  (expanded ? saved : saved.slice(0, 3)).forEach((entry, index) => {
    const item = document.createElement('li');
    const current = destinations === undefined ? undefined : resolveSaved(entry, destinations);
    const label =
      current?.title ?? (destinations === undefined ? 'Saved reference' : 'Reference unavailable in this build');
    if (expanded && filter?.value && !label.toLowerCase().includes(filter.value.toLowerCase().trim())) return;
    if (current) {
      const link = document.createElement('a');
      link.href = withBase(base, current.path);
      link.textContent = label;
      item.append(link);
      if (current.outdated) {
        const warning = document.createElement('p');
        warning.textContent = 'Original section no longer exists; opens the topic instead.';
        item.append(warning);
      }
    } else {
      const missing = document.createElement('span');
      missing.textContent = label;
      item.append(missing);
    }
    const actions = document.createElement('div');
    actions.className = 'saved-controls';
    for (const action of expanded ? ['Up', 'Down', 'Remove'] : []) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'ux-button';
      control.textContent = action;
      control.setAttribute('aria-label', action + ' ' + label);
      control.dataset.savedAction = action;
      control.disabled = (action === 'Up' && index === 0) || (action === 'Down' && index === saved.length - 1);
      control.addEventListener('click', () => {
        mutate(status, () => {
          refresh();
          const currentIndex = saved.findIndex((candidate) => savedEqual(candidate, entry));
          if (currentIndex < 0) {
            render();
            return;
          }
          let next = [...saved];
          const target =
            action === 'Up'
              ? Math.max(0, currentIndex - 1)
              : action === 'Down'
                ? Math.min(currentIndex + 1, saved.length - 1)
                : Math.min(currentIndex, saved.length - 2);
          if (action === 'Remove') next = next.filter((candidate) => !savedEqual(candidate, entry));
          else {
            const moved = next.splice(currentIndex, 1)[0];
            if (moved) next.splice(target, 0, moved);
          }
          if (update(next, status)) {
            status.textContent = action === 'Remove' ? 'Saved link removed.' : 'Saved link moved.';
            render(target, action);
            if (saved.length === 0) document.querySelector<HTMLElement>('#saved-heading')?.focus();
          }
        });
      });
      actions.append(control);
    }
    item.append(actions);
    list.append(item);
  });
  if (focusIndex !== undefined && focusAction !== undefined) {
    const item = list.children[focusIndex];
    const focus =
      [...(item?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])].find(
        (button) => button.dataset.savedAction === focusAction,
      ) ?? item?.querySelector<HTMLElement>('a,button:not(:disabled)');
    focus?.focus();
  }
}
async function load(): Promise<void> {
  if (!status || saved.length === 0) {
    render();
    return;
  }
  status.textContent = 'Loading saved references…';
  render();
  try {
    const response = await fetch(withBase(base, 'saved-destinations.json'));
    if (!response.ok) throw new Error('Unavailable');
    const data = (await response.json()) as { version: string; destinations: SavedDestination[] };
    if (data.version !== document.documentElement.dataset.build || !Array.isArray(data.destinations))
      throw new Error('Version mismatch');
    destinations = data.destinations;
    status.textContent = 'Stored on this device only.';
    render();
  } catch {
    status.textContent = 'Cannot resolve saved links in this build. Try refreshing when online.';
  }
}
function closeConfirmation(): void {
  confirming = undefined;
  if (confirmation) confirmation.hidden = true;
  clear?.focus();
}
function askClear(): void {
  refresh();
  confirming = [...saved];
  if (!confirmation || !confirmText) return;
  confirmation.hidden = false;
  confirmText.textContent = 'Clear ' + String(saved.length) + ' saved references from this device?';
  cancel?.focus();
}
clear?.addEventListener('click', askClear);
cancel?.addEventListener('click', closeConfirmation);
confirmation?.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') closeConfirmation();
});
confirm?.addEventListener('click', () => {
  mutate(status ?? null, () => {
    refresh();
    if (!confirming || JSON.stringify(confirming) !== JSON.stringify(saved)) {
      askClear();
      return;
    }
    if (update([], status ?? null)) {
      closeConfirmation();
      render();
      const stable = document.querySelector<HTMLElement>('#saved-heading');
      stable?.focus();
      if (status) status.textContent = 'Saved references cleared.';
      const announcement = document.querySelector<HTMLElement>('[data-saved-announcement]');
      if (announcement) announcement.textContent = 'Saved references cleared.';
    }
  });
});
toggle?.addEventListener('click', () => {
  expanded = !expanded;
  if (filter) filter.value = '';
  render();
});
filter?.addEventListener('input', () => {
  render();
});
function synchronize(): void {
  refresh();
  if (destinations) render();
  else void load();
  if (confirming && JSON.stringify(confirming) !== JSON.stringify(saved)) askClear();
}
window.addEventListener('pageshow', synchronize);
window.addEventListener('storage', (event) => {
  if (event.key === SAVED_KEY || event.key === null) synchronize();
});
window.addEventListener('hashchange', () => {
  if (location.hash === '#saved-heading') {
    expanded = true;
    render();
    document.querySelector<HTMLElement>('#saved-heading')?.focus();
  }
});
void load();
