/**
 * Wires the interactive decision trees rendered by DecisionTree.astro (CH-112). The only state is the list of
 * answers; the visible path is re-derived from it on every change (core/content/decision-path).
 */
import {
  choose,
  walkPath,
  parseBranchConditions,
  type DecisionBranch,
  type DecisionGraph,
  type DecisionNode,
} from '../../core/content/decision-path';

function branchOf(button: HTMLButtonElement): DecisionBranch {
  const branch: DecisionBranch = { to: button.dataset.dtTo ?? '' };
  if (button.dataset.dtLabel !== undefined) branch.label = button.dataset.dtLabel;
  const onlyIf = parseBranchConditions(button.dataset.dtOnlyIf, button.hasAttribute('data-dt-guarded'));
  if (onlyIf !== undefined) branch.onlyIf = onlyIf;
  return branch;
}

function kindOf(value: string | undefined): DecisionNode['kind'] {
  return value === 'decision' || value === 'outcome' ? value : 'step';
}

/** Rebuilds the graph from the server-rendered cards, so the page carries no inline data. */
function readGraph(root: HTMLElement, cards: HTMLElement[]): DecisionGraph {
  const nodes = cards.map((card): DecisionNode => {
    const node: DecisionNode = { id: card.dataset.dtNode ?? '', kind: kindOf(card.dataset.dtKind) };
    if (card.dataset.dtNext !== undefined) node.next = card.dataset.dtNext;
    if (node.kind === 'decision') {
      node.branches = [...card.querySelectorAll<HTMLButtonElement>('[data-dt-choice]')].map(branchOf);
    }
    return node;
  });
  // Any missing or invalid condition is fail-closed, not a broader clinical branch.
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const node of nodes) {
    for (const branch of node.branches ?? []) {
      if (
        branch.onlyIf?.some((condition) => {
          const earlier = byId.get(condition.node);
          return (
            earlier?.kind !== 'decision' ||
            earlier.id === node.id ||
            !earlier.branches?.some((other) => other.label === condition.answer)
          );
        })
      )
        branch.onlyIf = [];
    }
  }
  return { start: root.dataset.dtStart ?? '', nodes };
}

function init(root: HTMLElement): void {
  const pathList = root.querySelector<HTMLOListElement>('[data-dt-path]');
  const pool = root.querySelector<HTMLOListElement>('[data-dt-pool]');
  const reset = root.querySelector<HTMLButtonElement>('[data-dt-reset]');
  const previous = root.querySelector<HTMLButtonElement>('[data-dt-previous]');
  const review = root.querySelector<HTMLDetailsElement>('[data-dt-review]');
  const history = root.querySelector<HTMLOListElement>('[data-dt-history]');
  if (pathList === null || pool === null) return;
  const cards = [...pool.querySelectorAll<HTMLElement>(':scope > [data-dt-node]')];
  const byId = new Map(cards.map((card) => [card.dataset.dtNode ?? '', card]));
  const graph = readGraph(root, cards);
  let answers: number[] = [];

  const render = (): HTMLElement | undefined => {
    const path = walkPath(graph, answers);
    answers = path.answers;
    const wanted = path.steps.flatMap((step) => {
      const card = byId.get(step.node.id);
      return card === undefined ? [] : [{ card, step }];
    });
    // Keep the unchanged head of the path in place (no replayed transition); return the rest to the pool.
    const shown = [...pathList.children];
    let keep = 0;
    while (keep < wanted.length && shown[keep] === wanted[keep]?.card) keep += 1;
    const leaving = shown.slice(keep);
    for (const card of leaving) {
      // A discarded answer must not remain marked even in the hidden server-rendered pool.
      for (const button of card.querySelectorAll<HTMLButtonElement>('[data-dt-choice]'))
        button.setAttribute('aria-pressed', 'false');
      pool.append(card);
    }
    wanted.forEach(({ card, step }, index) => {
      const state =
        step.node.kind !== 'decision'
          ? path.complete && index === wanted.length - 1
            ? 'end'
            : 'info'
          : step.choice === undefined
            ? 'active'
            : 'done';
      card.dataset.dtState = state;
      for (const button of card.querySelectorAll<HTMLButtonElement>('[data-dt-choice]')) {
        const index = Number(button.dataset.dtChoice);
        button.setAttribute('aria-pressed', String(index === step.choice));
        // A branch restricted by onlyIf is removed from the question when its conditions do not hold.
        button.hidden = step.offered?.includes(index) === false;
      }
      const warning = card.querySelector<HTMLElement>('[data-dt-guard-warning]');
      if (warning !== null) warning.hidden = !step.node.branches?.some((branch) => branch.onlyIf?.length === 0);
      if (index >= keep) pathList.append(card);
    });
    if (reset !== null) reset.disabled = answers.length === 0;
    if (previous !== null) previous.disabled = answers.length === 0;
    if (review !== null) {
      review.open = false;
      review.hidden = answers.length === 0;
    }
    if (history !== null) {
      // Only answers on the current walked path; no separate source of clinical wording or state.
      const answered = wanted.filter(({ step }) => step.choice !== undefined);
      history.replaceChildren(
        ...answered.map(({ card, step }, index) => {
          const item = document.createElement('li');
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'dt-option';
          button.dataset.dtRevise = String(index);
          const question = document.createElement('span');
          question.textContent = card.querySelector('.dt-text')?.textContent.trim() ?? '';
          const label = document.createElement('span');
          label.textContent = step.node.branches?.[step.choice ?? -1]?.label ?? '';
          button.append(question, label);
          item.append(button);
          return item;
        }),
      );
    }
    if (root.dataset.dtEmbedded === 'true') root.dispatchEvent(new Event('dt-change', { bubbles: true }));
    return wanted.at(-1)?.card;
  };

  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('[data-dt-choice]');
    if (button === null) return;
    const card = button.closest<HTMLElement>('[data-dt-node]');
    if (card?.parentElement !== pathList) return;
    const before = answers.join();
    answers = choose(graph, answers, card.dataset.dtNode ?? '', Number(button.dataset.dtChoice));
    if (answers.join() === before) return;
    render()?.focus();
  });
  root.addEventListener('dt-reset', () => {
    answers = [];
    render();
  });
  const revise = (index: number): void => {
    if (!Number.isInteger(index) || index < 0 || index >= answers.length) return;
    answers = answers.slice(0, index);
    render()?.focus();
  };
  previous?.addEventListener('click', () => {
    revise(answers.length - 1);
  });
  history?.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('[data-dt-revise]');
    if (button === null || !history.contains(button)) return;
    revise(Number(button.dataset.dtRevise));
  });
  reset?.addEventListener('click', () => {
    answers = [];
    render();
    pathList.querySelector<HTMLElement>('[data-dt-state="active"]')?.focus();
  });

  render();
  root.hidden = false;
  // The whole static flowchart stays available, collapsed, under the tree.
  const whole = root.closest('figure')?.querySelector<HTMLDetailsElement>('[data-dt-whole]');
  if (whole !== undefined && whole !== null) whole.open = false;
}

for (const root of document.querySelectorAll<HTMLElement>('[data-decision-tree]')) init(root);

// The answers are ephemeral, including a page kept alive by the browser's back/forward cache.
// Reset before it is frozen; same-document hash navigation does not dispatch pagehide.
window.addEventListener('pagehide', () => {
  for (const tree of document.querySelectorAll(
    '[data-parallel-tree], [data-decision-tree]:not([data-dt-embedded="true"])',
  ))
    tree.dispatchEvent(new Event('dt-reset'));
});
