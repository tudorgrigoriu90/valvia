/**
 * Flowcharts redrawn in Valvia's own format (decision PO-11): graph checks for the content
 * pipeline and the nested layout the site renders. Pure functions.
 */
import type { Flowchart, FlowchartNode } from '../../schema/generated/topic';
import { explorePaths, walkPath } from './decision-path';
import type { PathSegment } from './yaml';

export interface FlowchartProblem {
  /** Path inside the flowchart object. */
  path: PathSegment[];
  message: string;
}

type RecommendationClass = NonNullable<Extract<FlowchartNode, { kind: 'outcome' }>['recommendationClass']>;

/** Outgoing edges of a node with their path inside the flowchart. */
function edges(node: FlowchartNode, index: number): { to: string; path: PathSegment[]; label?: string }[] {
  if (node.kind === 'decision') {
    return node.branches.map((branch, b) => ({
      to: branch.to,
      path: ['nodes', index, 'branches', b, 'to'],
      label: branch.label,
    }));
  }
  if (node.kind === 'step' && node.next !== undefined) return [{ to: node.next, path: ['nodes', index, 'next'] }];
  return [];
}

/** `onlyIf` conditions name an existing question and one of its answers, and not the branch's own question. */
function checkConditions(
  flowchart: Flowchart,
  indexById: Map<string, { node: FlowchartNode; index: number }>,
): FlowchartProblem[] {
  const problems: FlowchartProblem[] = [];
  flowchart.nodes.forEach((node, index) => {
    if (node.kind !== 'decision') return;
    node.branches.forEach((branch, b) => {
      (branch.onlyIf ?? []).forEach((condition, c) => {
        const path: PathSegment[] = ['nodes', index, 'branches', b, 'onlyIf', c];
        const target = indexById.get(condition.node)?.node;
        if (target?.kind !== 'decision' || condition.node === node.id) {
          problems.push({
            path: [...path, 'node'],
            message: `onlyIf must name an earlier question, not '${condition.node}'`,
          });
        } else if (!target.branches.some((other) => other.label === condition.answer)) {
          problems.push({
            path: [...path, 'answer'],
            message: `question '${condition.node}' has no answer '${condition.answer}'`,
          });
        }
      });
    });
  });
  return problems;
}

/**
 * With `onlyIf` conditions: no question may offer no answer, every node must be reachable on some answer path
 * and every conditional branch must be offered somewhere.
 */
function checkAnswerPaths(flowchart: Flowchart): FlowchartProblem[] {
  const problems: FlowchartProblem[] = [];
  const { paths, deadEnds } = explorePaths(flowchart);
  for (const dead of deadEnds) {
    problems.push({
      path: ['nodes', flowchart.nodes.findIndex((node) => node.id === dead.node), 'branches'],
      message: `question '${dead.node}' offers no answer after the answers [${dead.answers.join(', ')}]`,
    });
  }
  const reached = new Set<string>();
  const taken = new Set<string>();
  for (const { answers } of paths) {
    for (const step of walkPath(flowchart, answers).steps) {
      reached.add(step.node.id);
      if (step.choice !== undefined) taken.add(`${step.node.id}#${String(step.choice)}`);
    }
  }
  flowchart.nodes.forEach((node, index) => {
    if (!reached.has(node.id)) {
      problems.push({ path: ['nodes', index, 'id'], message: `node '${node.id}' is not reached by any answer path` });
    }
    if (node.kind !== 'decision' || !reached.has(node.id)) return;
    node.branches.forEach((branch, b) => {
      if (branch.onlyIf !== undefined && !taken.has(`${node.id}#${String(b)}`)) {
        problems.push({
          path: ['nodes', index, 'branches', b, 'onlyIf'],
          message: `branch '${branch.label}' is never offered: its onlyIf conditions never hold`,
        });
      }
    });
  });
  return problems;
}

/** Parallel choices are independent subtrees: root targets and outcome priorities must be real. */
function checkParallelStart(flowchart: Flowchart): FlowchartProblem[] {
  const config = flowchart.parallelStart;
  if (config === undefined) return [];
  const root = flowchart.nodes.find((node) => node.id === flowchart.start);
  if (root?.kind !== 'decision')
    return [{ path: ['parallelStart'], message: 'parallelStart requires a decision as the first node' }];
  const problems: FlowchartProblem[] = [];
  const targets = new Set(root.branches.map((branch) => branch.to));
  if (targets.size !== root.branches.length)
    problems.push({ path: ['parallelStart'], message: 'parallel root branch targets must be unique' });
  if (!targets.has(config.exclusiveTarget))
    problems.push({
      path: ['parallelStart', 'exclusiveTarget'],
      message: 'exclusive target must be an opening branch',
    });
  config.outcomeOrder.forEach((id, index) => {
    if (!flowchart.nodes.some((node) => node.id === id && node.kind === 'outcome'))
      problems.push({ path: ['parallelStart', 'outcomeOrder', index], message: 'outcome order must name an outcome' });
  });
  const independent = config.independentCheck;
  if (independent !== undefined) {
    if (!targets.has(independent.target) || independent.target === config.exclusiveTarget)
      problems.push({
        path: ['parallelStart', 'independentCheck', 'target'],
        message: 'independent check must name a non-exclusive opening branch',
      });
    const reachableOutcomes = (start: string): string[] => {
      const known = new Set<string>();
      const outcomes: string[] = [];
      const visit = (id: string): void => {
        if (known.has(id)) return;
        known.add(id);
        const node = flowchart.nodes.find((entry) => entry.id === id);
        if (node?.kind === 'outcome') outcomes.push(id);
        else if (node?.kind === 'decision')
          node.branches.forEach((branch) => {
            visit(branch.to);
          });
        else if (node?.next !== undefined) visit(node.next);
      };
      visit(start);
      return outcomes;
    };
    const checkOutcomes = reachableOutcomes(independent.target);
    if (!checkOutcomes.includes(independent.gate.requires))
      problems.push({
        path: ['parallelStart', 'independentCheck', 'gate', 'requires'],
        message: 'required outcome must be reachable from the independent check',
      });
    const exclusiveOutcomes = reachableOutcomes(config.exclusiveTarget);
    if (!exclusiveOutcomes.includes(independent.gate.outcome) || checkOutcomes.includes(independent.gate.outcome))
      problems.push({
        path: ['parallelStart', 'independentCheck', 'gate', 'outcome'],
        message: 'gated outcome must be reachable from the exclusive branch, not the independent check',
      });
  }
  Object.keys(config.branchDetails ?? {}).forEach((target) => {
    if (!targets.has(target))
      problems.push({
        path: ['parallelStart', 'branchDetails', target],
        message: 'branch detail must name an opening branch target',
      });
  });
  flowchart.nodes.forEach((node, index) => {
    if (node.kind !== 'decision') return;
    node.branches.forEach((branch, branchIndex) => {
      if (
        branch.onlyIf !== undefined &&
        (node.id === root.id || branch.onlyIf.some((condition) => condition.node === root.id))
      ) {
        problems.push({
          path: ['nodes', index, 'branches', branchIndex, 'onlyIf'],
          message: 'parallel branches cannot depend on the opening decision',
        });
      }
    });
  });
  return problems;
}

/** Unique ids, known references, no loops, every node reachable from `start`. */
export function checkFlowchart(flowchart: Flowchart): FlowchartProblem[] {
  const problems: FlowchartProblem[] = [];
  const indexById = new Map<string, { node: FlowchartNode; index: number }>();
  flowchart.nodes.forEach((node, index) => {
    if (indexById.has(node.id))
      problems.push({ path: ['nodes', index, 'id'], message: `duplicate node id '${node.id}'` });
    else indexById.set(node.id, { node, index });
  });

  if (!indexById.has(flowchart.start)) {
    problems.push({ path: ['start'], message: `start refers to unknown node '${flowchart.start}'` });
  }
  flowchart.nodes.forEach((node, index) => {
    for (const edge of edges(node, index)) {
      if (indexById.has(edge.to)) continue;
      const what = edge.label === undefined ? 'next' : `branch '${edge.label}'`;
      problems.push({ path: edge.path, message: `${what} refers to unknown node '${edge.to}'` });
    }
  });
  if (problems.length > 0) return problems;

  // Depth-first walk from the start: grey nodes are on the current path, so an edge to one closes a loop.
  const done = new Set<string>();
  const path: string[] = [];
  const visit = (id: string): void => {
    path.push(id);
    const entry = indexById.get(id);
    for (const edge of entry === undefined ? [] : edges(entry.node, entry.index)) {
      if (path.includes(edge.to)) {
        const loop = [...path.slice(path.indexOf(edge.to)), edge.to].join(' → ');
        problems.push({ path: edge.path, message: `the flowchart must not loop: ${loop}` });
      } else if (!done.has(edge.to)) visit(edge.to);
    }
    path.pop();
    done.add(id);
  };
  visit(flowchart.start);

  flowchart.nodes.forEach((node, index) => {
    if (!done.has(node.id)) {
      problems.push({ path: ['nodes', index, 'id'], message: `node '${node.id}' cannot be reached from the start` });
    }
  });
  problems.push(...checkConditions(flowchart, indexById), ...checkParallelStart(flowchart));
  if (problems.length > 0) return problems;
  return checkAnswerPaths(flowchart);
}

export interface FlowBranch {
  label: string;
  recommendationClass?: RecommendationClass;
  /** The branch's `onlyIf` conditions with the question text, for the static overview. */
  onlyIf?: { question: string; answer: string }[];
  chain: FlowItem[];
}

/**
 * One box in reading order. Steps and decisions are numbered the first time they appear; a later path
 * to the same step or decision becomes a `ref` ("continue at 4"). Outcomes are short and final, so a
 * shared outcome is repeated where it is reached instead of linked.
 */
export type FlowItem =
  | { kind: 'node'; node: FlowchartNode; number?: number; branches: FlowBranch[] }
  | { kind: 'ref'; node: FlowchartNode; number: number };

/** Nested chains for rendering: steps continue the chain, decisions split it. Expects a checked flowchart. */
export function flowchartLayout(flowchart: Flowchart): FlowItem[] {
  const byId = new Map(flowchart.nodes.map((node) => [node.id, node]));
  const numbers = new Map<string, number>();

  const chain = (startId: string): FlowItem[] => {
    const items: FlowItem[] = [];
    let id: string | undefined = startId;
    while (id !== undefined) {
      const node = byId.get(id);
      if (node === undefined) throw new Error(`flowchart refers to unknown node '${id}'`);
      if (node.kind === 'outcome') {
        items.push({ kind: 'node', node, branches: [] });
        break;
      }
      const seen = numbers.get(node.id);
      if (seen !== undefined) {
        items.push({ kind: 'ref', node, number: seen });
        break;
      }
      const number = numbers.size + 1;
      numbers.set(node.id, number);
      if (node.kind === 'decision') {
        const item: FlowItem = { kind: 'node', node, number, branches: [] };
        items.push(item);
        for (const branch of node.branches) {
          item.branches.push({
            label: branch.label,
            ...(branch.recommendationClass === undefined ? {} : { recommendationClass: branch.recommendationClass }),
            ...(branch.onlyIf === undefined
              ? {}
              : {
                  onlyIf: branch.onlyIf.map((condition) => ({
                    question: byId.get(condition.node)?.text ?? condition.node,
                    answer: condition.answer,
                  })),
                }),
            chain: chain(branch.to),
          });
        }
        break;
      }
      items.push({ kind: 'node', node, number, branches: [] });
      id = node.next;
    }
    return items;
  };
  return chain(flowchart.start);
}
