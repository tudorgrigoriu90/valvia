import { loadFinderIndex } from './finder-index';
import { suggestModels, type ModelSuggestion } from './finder-suggestions';
import type { FinderFilters } from './finder-model';

function highlighted(node: HTMLElement, text: string, start: number, end: number): void {
  const mark = document.createElement('mark');
  mark.textContent = text.slice(start, end);
  node.append(document.createTextNode(text.slice(0, start)), mark, document.createTextNode(text.slice(end)));
}
/** One suggestion list and active descendant per input; never navigate without an explicit selection. */
export function bindSuggestions(
  input: HTMLInputElement,
  host: HTMLElement,
  filters: () => FinderFilters,
  commit: (suggestion: ModelSuggestion) => void,
) {
  const list = host.querySelector<HTMLElement>('[data-suggestion-list]');
  const status = host.querySelector<HTMLElement>('[data-suggestion-status]');
  if (!list || !status || !list.id) return { update: () => undefined, close: () => undefined };
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-expanded', 'false');
  let generation = 0,
    active = -1;
  let suggestions: ModelSuggestion[] = [];
  let composing = false;
  const close = (): void => {
    ++generation;
    active = -1;
    suggestions = [];
    host.hidden = true;
    list.replaceChildren();
    status.textContent = '';
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  const select = (index: number): void => {
    const suggestion = suggestions[index];
    if (!suggestion) return;
    close();
    commit(suggestion);
    input.focus({ preventScroll: true });
  };
  const activate = (index: number): void => {
    active = index;
    for (const [i, option] of [...list.children].entries()) option.setAttribute('aria-selected', String(i === index));
    const option = list.children.item(index);
    if (option) {
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  };
  const update = (): void => {
    close();
    const ticket = generation;
    if (composing || input.value.normalize('NFKD').replace(/[^a-z0-9]/gi, '').length < 2) return;
    const query = input.value;
    void loadFinderIndex()
      .then((models) => {
        if (ticket !== generation || input.value !== query || composing) return;
        suggestions = suggestModels(query, filters(), models);
        if (!suggestions.length) return;
        list.replaceChildren(
          ...suggestions.map((suggestion, i) => {
            const option = document.createElement('li');
            option.role = 'option';
            option.id = list.id + '-option-' + suggestion.model.id;
            option.setAttribute('aria-selected', 'false');
            const name = document.createElement('span');
            name.className = 'suggestion-name';
            if (suggestion.matchText === suggestion.model.displayName)
              highlighted(name, suggestion.matchText, suggestion.start, suggestion.end);
            else name.textContent = suggestion.model.displayName;
            option.append(name);
            if (suggestion.matchText !== suggestion.model.displayName) {
              const alias = document.createElement('span');
              alias.className = 'suggestion-meta';
              alias.append('Matches: ');
              highlighted(alias, suggestion.matchText, suggestion.start, suggestion.end);
              option.append(alias);
            }
            const meta = document.createElement('span');
            meta.className = 'suggestion-meta';
            meta.textContent = [
              suggestion.model.manufacturer,
              suggestion.model.position,
              suggestion.model.type,
              'Adults',
            ]
              .filter(Boolean)
              .join(' · ');
            option.append(meta);
            option.addEventListener('pointerdown', (event) => {
              event.preventDefault();
            });
            option.addEventListener('click', () => {
              select(i);
            });
            return option;
          }),
        );
        host.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        status.textContent = `${String(suggestions.length)} prosthetic valve suggestion${suggestions.length === 1 ? '' : 's'}`;
      })
      .catch(() => {
        if (ticket === generation) close();
      });
  };
  input.addEventListener('input', update);
  input.addEventListener('compositionstart', () => {
    composing = true;
    close();
  });
  input.addEventListener('compositionend', () => {
    composing = false;
    update();
  });
  input.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') {
      close();
      return;
    }
    if (event.key === 'Escape' && !host.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (composing || !suggestions.length || host.hidden) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      activate(
        event.key === 'ArrowDown'
          ? (active + 1) % suggestions.length
          : active < 0
            ? suggestions.length - 1
            : (active + suggestions.length - 1) % suggestions.length,
      );
    } else if (event.key === 'Enter' && active >= 0) {
      event.preventDefault();
      event.stopPropagation();
      select(active);
    }
  });
  // Do not collapse the suggestion group between pointer-down and click on an
  // ordinary result beneath it (especially during a mobile tap). Tab/Escape close
  // explicitly; moving outside this form closes normally without moving its targets.
  const owner = input.closest('form') ?? host.parentElement;
  const outside = (event: Event) => {
    if (event.target instanceof Node && owner && !owner.contains(event.target)) close();
  };
  document.addEventListener('focusin', outside);
  document.addEventListener('pointerdown', outside);
  return { update, close };
}
