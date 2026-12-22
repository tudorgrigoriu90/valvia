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
  branches?: readonly DecisionBranch[];
}

/**
 * A branch is offered only when every `onlyIf` condition holds on the path walked so far: the named question
 * was answered with the branch carrying that label (CH-117, audit 01). Branch indices never shift, so a
 * hidden branch keeps its index and answers stay valid.
 */
export interface DecisionBranch {
  to: string;
  label?: string;
  onlyIf?: readonly BranchCondition[];
}

export interface BranchCondition {
  node: string;
  answer: string;
}

/** Empty is deliberately an invalid guard, never a permissive one. */
export function parseBranchConditions(value: string | undefined, guarded: boolean): BranchCondition[] | undefined {
  if (value === undefined) return guarded ? [] : undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length === 0) return [];
    const conditions: BranchCondition[] = [];
    for (const entry of parsed as unknown[]) {
      if (typeof entry !== 'object' || entry === null || !('node' in entry) || !('answer' in entry)) return [];
      if (
        typeof entry.node !== 'string' ||
        entry.node === '' ||
        typeof entry.answer !== 'string' ||
        entry.answer === ''
      )
        return [];
      conditions.push({ node: entry.node, answer: entry.answer });
    }
    return conditions;
  } catch {
    return [];
  }
}

export interface DecisionGraph<N extends DecisionNode = DecisionNode> {
  start: string;
  nodes: readonly N[];
}

export interface PathStep<N extends DecisionNode> {
  node: N;
  /** Branch index chosen at an answered question; absent for steps, outcomes and the open question. */
  choice?: number;
  /** For a question: the indices of the branches offered on this path, in source order. */
  offered?: number[];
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
  /** Label of the answer given at each question passed so far. */
  const given = new Map<string, string | undefined>();
  const offered = (question: N): number[] =>
    (question.branches ?? []).flatMap((branch, index) =>
      branch.onlyIf === undefined ||
      (branch.onlyIf.length > 0 && branch.onlyIf.every((condition) => given.get(condition.node) === condition.answer))
        ? [index]
        : [],
    );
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
    const open = offered(node);
    const branch = choice === undefined || !open.includes(choice) ? undefined : node.branches?.[choice];
    if (choice === undefined || branch === undefined) {
      steps.push({ node, offered: open });
      return { steps, answers: used, current: node, complete: false };
    }
    steps.push({ node, choice, offered: open });
    given.set(node.id, branch.label);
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
      if (step.offered?.includes(branch) !== true) return path.answers;
      if (step.choice === branch) return path.answers;
      return [...path.answers.slice(0, question), branch];
    }
    question += 1;
  }
  return path.answers;
}

/** Every complete answer sequence and every dead end (a question that offers no branch on that path). */
export function explorePaths(graph: DecisionGraph): {
  paths: { answers: number[]; end: string }[];
  deadEnds: { answers: number[]; node: string }[];
} {
  const paths: { answers: number[]; end: string }[] = [];
  const deadEnds: { answers: number[]; node: string }[] = [];
  const explore = (answers: number[]): void => {
    const path = walkPath(graph, answers);
    if (path.complete) {
      paths.push({ answers: path.answers, end: path.current.id });
      return;
    }
    const open = path.steps.at(-1)?.offered ?? [];
    if (open.length === 0) deadEnds.push({ answers: path.answers, node: path.current.id });
    for (const branch of open) explore([...path.answers, branch]);
  };
  explore([]);
  return { paths, deadEnds };
}

/** Every complete answer sequence with the id of the node it ends at, offered branches in source order. */
export function everyPath(graph: DecisionGraph): { answers: number[]; end: string }[] {
  return explorePaths(graph).paths;
}
