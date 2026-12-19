/**
 * Interactive reading of a redrawn algorithm (CH-112): the visible decision path is derived from the answers
 * given so far, never stored as per-branch visibility flags. Pure functions over the flowchart graph
 * (decision PO-11), so the clinical logic stays in content and the page only renders a path.
 */

/** The part of a flowchart node the walk needs; `FlowchartNode` from the schema satisfies it. */
export interface DecisionNode {
  id: string;
  kind: 'step' | 'decision' | 'outcome';
  next?: string;
  branches?: readonly { to: string }[];
}

export interface DecisionGraph<N extends DecisionNode = DecisionNode> {
  start: string;
  nodes: readonly N[];
}

export interface PathStep<N extends DecisionNode> {
  node: N;
  /** Branch index chosen at an answered question; absent for steps, outcomes and the open question. */
  choice?: number;
}

export interface DecisionPath<N extends DecisionNode> {
  /** Nodes from the start to the open question or the end, in reading order. */
  steps: PathStep<N>[];
  /** The answers actually used: invalid or surplus answers are dropped. */
  answers: number[];
  /** The last node on the path: the open question, or the end once `complete`. */
  current: N;
  /** True once an outcome (or a step without a next node) is reached. */
  complete: boolean;
}

/**
 * Walks from the start, taking `answers[i]` (a branch index) at the i-th question met. Stops at the first
 * unanswered question or at the end; an answer naming no branch counts as unanswered.
 */
export function walkPath<N extends DecisionNode>(graph: DecisionGraph<N>, answers: readonly number[]): DecisionPath<N> {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const steps: PathStep<N>[] = [];
  const used: number[] = [];
  const seen = new Set<string>();
  const find = (id: string): N => {
    const node = byId.get(id);
    if (node === undefined) throw new Error(`decision graph refers to unknown node '${id}'`);
    if (seen.has(id)) throw new Error(`decision graph loops back to '${id}'`);
    seen.add(id);
    return node;
  };
  let node = find(graph.start);
  for (;;) {
    if (node.kind !== 'decision') {
      steps.push({ node });
      if (node.kind === 'outcome' || node.next === undefined)
        return { steps, answers: used, current: node, complete: true };
      node = find(node.next);
      continue;
    }
    const choice = answers[used.length];
    const branch = choice === undefined ? undefined : node.branches?.[choice];
    if (choice === undefined || branch === undefined) {
      steps.push({ node });
      return { steps, answers: used, current: node, complete: false };
    }
    steps.push({ node, choice });
    used.push(choice);
    node = find(branch.to);
  }
}

/**
 * Answers `nodeId` with `branch`: keeps the answers before that question and drops every answer after it,
 * so the downstream path is recalculated. A question off the current path or an unknown branch changes nothing.
 */
export function choose(graph: DecisionGraph, answers: readonly number[], nodeId: string, branch: number): number[] {
  const path = walkPath(graph, answers);
  let question = 0;
  for (const step of path.steps) {
    if (step.node.kind !== 'decision') continue;
    if (step.node.id === nodeId) {
      if (step.node.branches?.[branch] === undefined) return path.answers;
      if (step.choice === branch) return path.answers;
      return [...path.answers.slice(0, question), branch];
    }
    question += 1;
  }
  return path.answers;
}

/** Every complete answer sequence with the id of the node it ends at, branches in source order. */
export function everyPath(graph: DecisionGraph): { answers: number[]; end: string }[] {
  const found: { answers: number[]; end: string }[] = [];
  const explore = (answers: number[]): void => {
    const path = walkPath(graph, answers);
    if (path.complete) {
      found.push({ answers: path.answers, end: path.current.id });
      return;
    }
    (path.current.branches ?? []).forEach((_, branch) => {
      explore([...path.answers, branch]);
    });
  };
  explore([]);
  return found;
}
