import {
  allCataloguePairs,
  catalogueKey,
  parseSelection,
  selectionParams,
  setSelection,
  type Selection,
} from '../../core/interactions/catalogue';
import { lesion } from '../../core/interactions/model';
const root = document.querySelector<HTMLElement>('[data-private-explorer]');
if (root && document.documentElement.dataset.privateAtlasPreview === 'true') {
  const inputs = [...root.querySelectorAll<HTMLInputElement>('[data-lesion]')];
  const cards = [...root.querySelectorAll<HTMLElement>('[data-pair-card]')];
  const options = root.querySelector<HTMLElement>('[data-pair-options]');
  const status = root.querySelector<HTMLElement>('[data-pair-status]');
  let state: Selection = parseSelection(new URLSearchParams(location.search));
  let previousKey: string | undefined;
  const focus = (card: HTMLElement, path: string, target?: string) => {
    card
      .querySelectorAll<HTMLButtonElement>('[data-path]')
      .forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.path === path)); });
    card.querySelectorAll<HTMLElement>('[data-branch]').forEach((n) => {
      n.dataset.highlight = String(path !== 'both' && n.dataset.branch === path);
    });
    card
      .querySelectorAll<HTMLButtonElement>('[data-target]')
      .forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.target === target)); });
    card.querySelectorAll<HTMLElement>('[data-direction]').forEach((n) => {
      n.dataset.highlight = String(n.dataset.direction === target);
    });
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
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = pair.join(' + ');
        button.setAttribute('aria-pressed', String(catalogueKey(...pair) === key));
        button.addEventListener('click', () => {
          state = { lesions: state.lesions, pair };
          render(true);
        });
        options.append(button);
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
  });
  for (const card of cards) {
    card.querySelectorAll<HTMLButtonElement>('[data-path]').forEach((b) => { b.addEventListener('click', () => {
        const target = card.querySelector<HTMLButtonElement>('[data-target][aria-pressed=true]')?.dataset.target;
        focus(card, b.dataset.path ?? 'both', target);
      }); },
    );
    card.querySelectorAll<HTMLButtonElement>('[data-target]').forEach((b) => { b.addEventListener('click', () => {
        const path = card.querySelector<HTMLButtonElement>('[data-path][aria-pressed=true]')?.dataset.path ?? 'both';
        focus(card, path, b.dataset.target);
      }); },
    );
  }
  addEventListener('popstate', () => {
    state = parseSelection(new URLSearchParams(location.search));
    previousKey = undefined;
    render();
  });
  render();
  root.querySelector('[data-review-export]')?.addEventListener('click', () => {
    const reviewer = root.querySelector<HTMLInputElement>('[data-reviewer]')?.value.trim();
    const date = root.querySelector<HTMLInputElement>('[data-review-date]')?.value;
    const output = root.querySelector<HTMLTextAreaElement>('[data-review-output]');
    if (!output) return;
    if (!reviewer || !date) {
      output.value = 'Please enter reviewer and review date.';
      return;
    }
    const records = [...root.querySelectorAll<HTMLElement>('[data-review-id]')]
      .map((section) => ({
        id: section.dataset.reviewId,
        digest: section.dataset.reviewDigest,
        decisions: [...section.querySelectorAll<HTMLSelectElement>('[data-review-direction]')].map((select) => ({
          target: select.dataset.reviewDirection,
          status: select.value,
        })),
        comments: section.querySelector<HTMLTextAreaElement>('[data-review-comment]')?.value ?? '',
      }))
      .filter((record) => record.comments || record.decisions.some((d) => d.status !== 'unreviewed'));
    output.value = JSON.stringify({ reviewer, date, records, publication: false }, null, 2);
    output.focus();
    output.select();
  });
}
