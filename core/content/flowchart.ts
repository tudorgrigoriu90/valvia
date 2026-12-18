/**
 * Flowcharts redrawn in Valvia's own format (decision PO-11): graph checks for the content
 * pipeline and the nested layout the site renders. Pure functions.
 */
import type { Flowchart, FlowchartNode } from '../../schema/generated/topic';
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
  return problems;
}

export interface FlowBranch {
  label: string;
  recommendationClass?: RecommendationClass;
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
