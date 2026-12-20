/**
 * Wires the interactive decision trees rendered by DecisionTree.astro (CH-112). The only state is the list of
 * answers; the visible path is re-derived from it on every change (core/content/decision-path).
 */
import {
  choose,
  walkPath,
  type BranchCondition,
  type DecisionBranch,
  type DecisionGraph,
  type DecisionNode,
} from '../../core/content/decision-path';

/** Reads a button's `onlyIf` conditions (rendered as JSON by DecisionTree.astro); anything malformed is ignored. */
function conditionsOf(value: string | undefined): BranchCondition[] | undefined {
  if (value === undefined) return undefined;
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed)) return undefined;
  return parsed.flatMap((entry: unknown) => {
    if (typeof entry !== 'object' || entry === null || !('node' in entry) || !('answer' in entry)) return [];
    const { node, answer } = entry;
    return typeof node === 'string' && typeof answer === 'string' ? [{ node, answer }] : [];
  });
}

function branchOf(button: HTMLButtonElement): DecisionBranch {
  const branch: DecisionBranch = { to: button.dataset.dtTo ?? '' };
  if (button.dataset.dtLabel !== undefined) branch.label = button.dataset.dtLabel;
  const onlyIf = conditionsOf(button.dataset.dtOnlyIf);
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
  return { start: root.dataset.dtStart ?? '', nodes };
}

const reducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Removed cards go back to the pool at once (state stays simple); a brief inert copy fades out after the path so
 * the removal is visible. Skipped with reduced motion.
 */
function fadeOut(cards: Element[], pathList: HTMLElement): void {
  if (reducedMotion() || typeof Element.prototype.animate !== 'function') return;
  const ghost = document.createElement('div');
  ghost.className = 'dt-ghost';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.inert = true;
  for (const card of cards) {
    const copy = card.cloneNode(true);
    if (copy instanceof Element) {
      copy.removeAttribute('tabindex');
      for (const element of [copy, ...copy.querySelectorAll('[id]')]) element.removeAttribute('id');
      ghost.append(copy);
    }
  }
  pathList.after(ghost);
  const fade = ghost.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: 180, easing: 'ease-in' });
  void fade.finished.finally(() => {
    ghost.remove();
  });
}

function init(root: HTMLElement): void {
  const pathList = root.querySelector<HTMLOListElement>('[data-dt-path]');
  const pool = root.querySelector<HTMLOListElement>('[data-dt-pool]');
  const reset = root.querySelector<HTMLButtonElement>('[data-dt-reset]');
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
    if (leaving.length > 0) fadeOut(leaving, pathList);
    for (const card of leaving) pool.append(card);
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
      if (index >= keep) pathList.append(card);
    });
    if (reset !== null) reset.disabled = answers.length === 0;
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
