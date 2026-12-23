import { withBase } from '../../core/site/base-path';
import {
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
const itemFor = (button: HTMLButtonElement): SavedLink => {
  const id = button.dataset.saveId ?? '';
  const anchor = button.dataset.saveAnchor;
  return anchor === undefined || anchor === '' ? { id } : { id, anchor };
};
function syncButtons(): void {
  for (const button of buttons) {
    const selected = saved.some((entry) => savedEqual(entry, itemFor(button)));
    button.setAttribute('aria-pressed', String(selected));
    button.textContent = selected
      ? 'Remove saved ' + (button.dataset.saveLabel ?? 'link')
      : 'Save ' + (button.dataset.saveLabel ?? 'link');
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
    const exists = saved.some((item) => savedEqual(item, entry));
    if (!exists && saved.length >= 100) {
      if (message) message.textContent = 'Remove a saved link before adding another.';
      return;
    }
    if (update(exists ? saved.filter((item) => !savedEqual(item, entry)) : [...saved, entry], message) && message)
      message.textContent = exists ? 'Removed from saved links.' : 'Saved on this device.';
  });
}
syncButtons();
const base = document.documentElement.dataset.base ?? '/';
function render(focusIndex?: number, focusAction?: string): void {
  if (!section || !list || !status) return;
  section.hidden = saved.length === 0;
  list.replaceChildren();
  if (saved.length === 0) return;
  saved.forEach((entry, index) => {
    const item = document.createElement('li');
    const current = destinations === undefined ? undefined : resolveSaved(entry, destinations);
    const label =
      current?.title ?? (destinations === undefined ? 'Saved reference' : 'Reference unavailable in this build');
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
    for (const action of ['Up', 'Down', 'Remove']) {
      const control = document.createElement('button');
      control.type = 'button';
      control.className = 'ux-button';
      control.textContent = action;
      control.setAttribute('aria-label', action + ' ' + label);
      control.dataset.savedAction = action;
      control.disabled = (action === 'Up' && index === 0) || (action === 'Down' && index === saved.length - 1);
      control.addEventListener('click', () => {
        let next = [...saved];
        const target = action === 'Up' ? index - 1 : action === 'Down' ? index + 1 : Math.min(index, saved.length - 2);
        if (action === 'Remove') next = next.filter((_, i) => i !== index);
        else {
          const moved = next.splice(index, 1)[0];
          if (moved) next.splice(target, 0, moved);
        }
        if (update(next, status)) {
          status.textContent = action === 'Remove' ? 'Saved link removed.' : 'Saved link moved.';
          render(target, action);
        }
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
  if (!status || saved.length === 0) return;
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
section?.querySelector('[data-saved-clear]')?.addEventListener('click', () => {
  if (update([], status ?? null)) render();
});
window.addEventListener('pageshow', () => {
  saved = readSaved(storage);
  syncButtons();
  if (destinations) render();
});
void load();
