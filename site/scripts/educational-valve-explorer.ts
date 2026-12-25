import {
  allCataloguePairs,
  catalogueKey,
  parseSelection,
  selectionParams,
  setSelection,
  type Selection,
} from '../../core/interactions/catalogue';
import { lesion } from '../../core/interactions/model';
const root = document.querySelector<HTMLElement>('[data-educational-explorer]');
if (root) {
  const inputs = [...root.querySelectorAll<HTMLInputElement>('[data-lesion]')];
  const cards = [...root.querySelectorAll<HTMLElement>('[data-pair-card]')];
  const options = root.querySelector<HTMLElement>('[data-pair-options]');
  const status = root.querySelector<HTMLElement>('[data-pair-status]');
  const warnings = root.querySelector<HTMLElement>('[data-selection-warnings]');
  const warningList = root.querySelector<HTMLElement>('[data-warning-list]');
  let state: Selection = parseSelection(new URLSearchParams(location.search));
  let previousKey: string | undefined;
  const focus = (card: HTMLElement, path: string, target?: string) => {
    card.querySelectorAll<HTMLButtonElement>('[data-path]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.path === path));
    });
    card.querySelectorAll<HTMLElement>('[data-branch]').forEach((n) => {
      n.dataset.highlight = String(path !== 'both' && n.dataset.branch === path);
    });
    card.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.target === target));
    });
    card.querySelectorAll<HTMLElement>('[data-direction]').forEach((n) => {
      n.dataset.highlight = String(n.dataset.direction === target);
    });
    const pathStatus = card.querySelector<HTMLElement>('[data-path-status]');
    if (pathStatus)
      pathStatus.textContent =
        (path === 'both' ? 'Both paths visible.' : 'Path ' + path + ' highlighted; comparison retained.') +
        (target ? ' Assessing ' + target + '.' : '');
  };
  const render = (write = false) => {
    for (const input of inputs) {
      const id = lesion(input.dataset.lesion);
      input.checked = !!id && state.lesions.includes(id);
    }
    const key = state.pair ? catalogueKey(...state.pair) : undefined;
    const show = key ?? (state.lesions.length === 0 && !state.error ? 'AS+TR' : undefined);
    for (const card of cards) {
      card.hidden = card.dataset.pairCard !== show;
      const demo = card.querySelector<HTMLElement>('[data-demo-label]');
      if (demo) demo.hidden = !!key || show !== 'AS+TR';
      if (!card.hidden && previousKey !== show) focus(card, 'both', state.target);
    }
    previousKey = show;
    if (show && !cards.some((c) => c.dataset.pairCard === show) && status)
      status.textContent = 'Unavailable comparison.';
    if (status)
      status.textContent =
        state.error ??
        (state.lesions.length === 1
          ? 'Choose another lesion.'
          : state.lesions.length > 1
            ? `${String(allCataloguePairs(state.lesions).length)} possible pair comparisons; do not combine example values.`
            : 'No selection. Labelled teaching demonstration.');
    if (options) {
      options.replaceChildren();
      for (const pair of allCataloguePairs(state.lesions)) {
        const pairCode = catalogueKey(...pair);
        if (!pairCode) continue;
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = pair.join(' + ');
        button.setAttribute('aria-pressed', String(catalogueKey(...pair) === key));
        button.dataset.pairOption = pairCode;
        button.addEventListener('click', () => {
          state = { lesions: state.lesions, pair };
          render(true);
          options.querySelector<HTMLButtonElement>('[data-pair-option="' + pairCode + '"]')?.focus();
        });
        options.append(button);
      }
    }
    if (warnings && warningList) {
      warnings.hidden = state.lesions.length < 3;
      warningList.replaceChildren();
      if (!warnings.hidden)
        for (const selected of allCataloguePairs(state.lesions)) {
          const selectedCard = cards.find((card) => card.dataset.pairCard === catalogueKey(...selected));
          const item = document.createElement('li');
          const label = document.createElement('strong');
          label.textContent = selected.join(' + ');
          item.append(label);
          for (const direction of selectedCard?.querySelectorAll('[data-direction]') ?? []) {
            const p = document.createElement('p');
            p.textContent = direction.textContent.trim();
            item.append(p);
          }
          if (!selectedCard) item.append(' — unavailable; no effect inferred.');
          warningList.append(item);
        }
    }
    if (write) {
      const url = new URL(location.href);
      url.search = selectionParams(state).toString();
      history.pushState(null, '', url);
    }
  };
  for (const input of inputs)
    input.addEventListener('change', () => {
      state = setSelection(
        state,
        inputs
          .filter((i) => i.checked)
          .map((i) => lesion(i.dataset.lesion))
          .filter((x) => x !== undefined),
      );
      render(true);
    });
  root.querySelector('[data-pair-reset]')?.addEventListener('click', () => {
    state = { lesions: [] };
    previousKey = undefined;
    render(true);
    inputs[0]?.focus();
  });
  for (const card of cards) {
    card.querySelectorAll<HTMLButtonElement>('[data-path]').forEach((b) => {
      b.addEventListener('click', () => {
        const target = card.querySelector<HTMLButtonElement>('[data-target][aria-pressed=true]')?.dataset.target;
        focus(card, b.dataset.path ?? 'both', target);
      });
    });
    card.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((b) => {
      b.addEventListener('click', () => {
        const path = card.querySelector<HTMLButtonElement>('[data-path][aria-pressed=true]')?.dataset.path ?? 'both';
        focus(card, path, b.dataset.target);
      });
    });
  }
  addEventListener('popstate', () => {
    state = parseSelection(new URLSearchParams(location.search));
    previousKey = undefined;
    render();
  });
  render();
}
