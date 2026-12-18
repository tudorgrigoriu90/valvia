import { describe, expect, it } from 'vitest';
import type { Flowchart } from '../../schema/generated/topic';
import { checkFlowchart, flowchartLayout, type FlowItem } from './flowchart';

/** Severe AS shape: a decision, a shared step and two shared outcomes. */
const CHART: Flowchart = {
  start: 'symptoms',
  nodes: [
    {
      id: 'symptoms',
      kind: 'decision',
      text: 'Symptoms?',
      branches: [
        { label: 'Yes', to: 'heart-team', recommendationClass: 'I' },
        { label: 'No', to: 'lvef' },
      ],
    },
    {
      id: 'lvef',
      kind: 'decision',
      text: 'LVEF < 50%?',
      branches: [
        { label: 'Yes', to: 'heart-team' },
        { label: 'No', to: 'follow-up' },
      ],
    },
    { id: 'heart-team', kind: 'step', text: 'Heart Team evaluation', next: 'intervention' },
    { id: 'intervention', kind: 'outcome', text: 'Intervention', recommendationClass: 'I' },
    { id: 'follow-up', kind: 'outcome', text: 'Periodic follow-up' },
  ],
};

function shape(items: FlowItem[]): unknown[] {
  return items.map((item) =>
    item.kind === 'ref'
      ? `→ ${String(item.number)} ${item.node.id}`
      : item.branches.length === 0
        ? `${item.number === undefined ? '' : `${String(item.number)} `}${item.node.id}`
        : { [`${String(item.number)} ${item.node.id}`]: item.branches.map((b) => [b.label, shape(b.chain)]) },
  );
}

describe('checkFlowchart', () => {
  it('accepts a connected acyclic flowchart whose nodes are all reachable', () => {
    expect(checkFlowchart(CHART)).toEqual([]);
  });

  it('reports an unknown start, next and branch target with their path', () => {
    const chart: Flowchart = {
      start: 'nowhere',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'missing' },
        {
          id: 'b',
          kind: 'decision',
          text: 'B',
          branches: [
            { label: 'x', to: 'a' },
            { label: 'y', to: 'gone' },
          ],
        },
      ],
    };
    expect(checkFlowchart(chart)).toEqual([
      { path: ['start'], message: "start refers to unknown node 'nowhere'" },
      { path: ['nodes', 0, 'next'], message: "next refers to unknown node 'missing'" },
      { path: ['nodes', 1, 'branches', 1, 'to'], message: "branch 'y' refers to unknown node 'gone'" },
    ]);
  });

  it('reports duplicate node ids', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'b' },
        { id: 'b', kind: 'outcome', text: 'B' },
        { id: 'a', kind: 'outcome', text: 'C' },
      ],
    };
    expect(checkFlowchart(chart)).toEqual([{ path: ['nodes', 2, 'id'], message: "duplicate node id 'a'" }]);
  });

  it('reports nodes that cannot be reached from the start', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'outcome', text: 'A' },
        { id: 'orphan', kind: 'outcome', text: 'B' },
      ],
    };
    expect(checkFlowchart(chart)).toEqual([
      { path: ['nodes', 1, 'id'], message: "node 'orphan' cannot be reached from the start" },
    ]);
  });

  it('reports a cycle at the edge that closes it', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'b' },
        {
          id: 'b',
          kind: 'decision',
          text: 'B',
          branches: [
            { label: 'again', to: 'a' },
            { label: 'stop', to: 'c' },
          ],
        },
        { id: 'c', kind: 'outcome', text: 'C' },
      ],
    };
    expect(checkFlowchart(chart)).toEqual([
      { path: ['nodes', 1, 'branches', 0, 'to'], message: 'the flowchart must not loop: a → b → a' },
    ]);
  });
});

describe('flowchartLayout', () => {
  it('lays the graph out as nested chains, numbering steps and decisions in reading order', () => {
    expect(shape(flowchartLayout(CHART))).toEqual([
      {
        '1 symptoms': [
          ['Yes', ['2 heart-team', 'intervention']],
          [
            'No',
            [
              {
                '3 lvef': [
                  ['Yes', ['→ 2 heart-team']],
                  ['No', ['follow-up']],
                ],
              },
            ],
          ],
        ],
      },
    ]);
  });

  it('keeps step chains flat and repeats shared outcomes instead of linking to them', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'b' },
        { id: 'b', kind: 'step', text: 'B', next: 'q' },
        {
          id: 'q',
          kind: 'decision',
          text: 'Q',
          branches: [
            { label: '1', to: 'end' },
            { label: '2', to: 'end' },
          ],
        },
        { id: 'end', kind: 'outcome', text: 'End' },
      ],
    };
    expect(shape(flowchartLayout(chart))).toEqual([
      '1 a',
      '2 b',
      {
        '3 q': [
          ['1', ['end']],
          ['2', ['end']],
        ],
      },
    ]);
  });

  it('ends a chain at a step without a next node', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A' },
        { id: 'b', kind: 'outcome', text: 'B' },
      ],
    };
    expect(shape(flowchartLayout(chart))).toEqual(['1 a']);
  });

  it('refuses to lay out a flowchart with a reference to an unknown node', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'x' },
        { id: 'b', kind: 'outcome', text: 'B' },
      ],
    };
    expect(() => flowchartLayout(chart)).toThrow("flowchart refers to unknown node 'x'");
  });
});
