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

  it('validates independent multi-selection starting branches and outcome ordering', () => {
    const parallel: Flowchart = {
      ...CHART,
      parallelStart: { exclusiveTarget: 'lvef', outcomeOrder: ['intervention', 'follow-up'], adaptation: 'Adaptation' },
    };
    expect(checkFlowchart(parallel)).toEqual([]);
    expect(
      checkFlowchart({
        ...parallel,
        parallelStart: {
          exclusiveTarget: 'missing',
          outcomeOrder: ['symptoms'],
          adaptation: 'Adaptation',
          branchDetails: { unknown: 'Detail' },
        },
      }).map((problem) => problem.path),
    ).toEqual([
      ['parallelStart', 'exclusiveTarget'],
      ['parallelStart', 'outcomeOrder', 0],
      ['parallelStart', 'branchDetails', 'unknown'],
    ]);
  });

  it('reports invalid independent check and gate without throwing on an unknown target', () => {
    const parallel: Flowchart = {
      ...CHART,
      parallelStart: {
        exclusiveTarget: 'lvef',
        outcomeOrder: ['intervention', 'follow-up'],
        adaptation: 'Adaptation',
        independentCheck: {
          target: 'missing',
          gate: { outcome: 'symptoms', requires: 'intervention', detail: 'Complete required check' },
        },
      },
    };
    expect(checkFlowchart(parallel).map((problem) => problem.path)).toEqual([
      ['parallelStart', 'independentCheck', 'target'],
      ['parallelStart', 'independentCheck', 'gate', 'requires'],
      ['parallelStart', 'independentCheck', 'gate', 'outcome'],
    ]);
  });

  it('rejects conditional branches that depend on the independent opening selection', () => {
    const parallel: Flowchart = {
      ...CHART,
      parallelStart: { exclusiveTarget: 'lvef', outcomeOrder: ['intervention'], adaptation: 'Adaptation' },
      nodes: [
        CHART.nodes[0],
        {
          id: 'lvef',
          kind: 'decision',
          text: 'LVEF?',
          branches: [
            { label: 'Yes', to: 'heart-team', onlyIf: [{ node: 'symptoms', answer: 'No' }] },
            { label: 'No', to: 'follow-up' },
          ],
        },
        { id: 'heart-team', kind: 'step', text: 'Heart Team evaluation', next: 'intervention' },
        { id: 'intervention', kind: 'outcome', text: 'Intervention' },
        { id: 'follow-up', kind: 'outcome', text: 'Periodic follow-up' },
      ],
    };
    expect(checkFlowchart(parallel)).toContainEqual({
      path: ['nodes', 1, 'branches', 0, 'onlyIf'],
      message: 'parallel branches cannot depend on the opening decision',
    });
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

/** Audit 01 shape: after Heart Team, the surveillance branch is for asymptomatic patients only. */
const CONDITIONAL: Flowchart = {
  start: 'symptoms',
  nodes: [
    {
      id: 'symptoms',
      kind: 'decision',
      text: 'Symptoms?',
      branches: [
        { label: 'Yes', to: 'heart-team' },
        { label: 'No', to: 'heart-team' },
      ],
    },
    {
      id: 'heart-team',
      kind: 'decision',
      text: 'Heart Team',
      branches: [
        { label: 'Intervention', to: 'intervention' },
        { label: 'Asymptomatic only', to: 'surveillance', onlyIf: [{ node: 'symptoms', answer: 'No' }] },
      ],
    },
    { id: 'intervention', kind: 'outcome', text: 'Intervention' },
    { id: 'surveillance', kind: 'outcome', text: 'Surveillance' },
  ],
};

describe('checkFlowchart with onlyIf conditions', () => {
  const withBranch = (branch: object): Flowchart => {
    const copy = structuredClone(CONDITIONAL);
    const node = copy.nodes.find((entry) => entry.id === 'heart-team');
    const restricted = node?.kind === 'decision' ? node.branches.at(1) : undefined;
    if (restricted !== undefined) Object.assign(restricted, branch);
    return copy;
  };

  it('accepts a conditional branch that some answer path offers', () => {
    expect(checkFlowchart(CONDITIONAL)).toEqual([]);
  });

  it('reports a condition that names an unknown node, a non-question or the branch’s own question', () => {
    for (const node of ['nowhere', 'intervention', 'heart-team']) {
      expect(checkFlowchart(withBranch({ onlyIf: [{ node, answer: 'No' }] }))).toEqual([
        {
          path: ['nodes', 1, 'branches', 1, 'onlyIf', 0, 'node'],
          message: `onlyIf must name an earlier question, not '${node}'`,
        },
      ]);
    }
  });

  it('reports a condition whose answer the question does not offer', () => {
    expect(checkFlowchart(withBranch({ onlyIf: [{ node: 'symptoms', answer: 'Maybe' }] }))).toEqual([
      {
        path: ['nodes', 1, 'branches', 1, 'onlyIf', 0, 'answer'],
        message: "question 'symptoms' has no answer 'Maybe'",
      },
    ]);
  });

  it('reports a branch that is never offered and the node only it leads to', () => {
    const chart: Flowchart = {
      start: 'symptoms',
      nodes: [
        {
          id: 'symptoms',
          kind: 'decision',
          text: 'Symptoms?',
          branches: [
            { label: 'Yes', to: 'intervention' },
            { label: 'No', to: 'surveillance', onlyIf: [{ node: 'other', answer: 'No' }] },
          ],
        },
        {
          id: 'other',
          kind: 'decision',
          text: 'Unreached on any answer path',
          branches: [
            { label: 'Yes', to: 'intervention' },
            { label: 'No', to: 'intervention' },
          ],
        },
        { id: 'intervention', kind: 'outcome', text: 'Intervention' },
        { id: 'surveillance', kind: 'outcome', text: 'Surveillance' },
      ],
    };
    expect(checkFlowchart(chart).map((problem) => problem.message)).toEqual([
      "node 'other' cannot be reached from the start",
    ]);
    const symptoms = chart.nodes.find((node) => node.id === 'symptoms');
    if (symptoms?.kind === 'decision') {
      symptoms.branches.push({ label: 'Unsure', to: 'other', onlyIf: [{ node: 'other', answer: 'Yes' }] });
    }
    expect(checkFlowchart(chart).map((problem) => problem.message)).toEqual([
      "branch 'No' is never offered: its onlyIf conditions never hold",
      "branch 'Unsure' is never offered: its onlyIf conditions never hold",
      "node 'other' is not reached by any answer path",
      "node 'surveillance' is not reached by any answer path",
    ]);
  });

  it('reports a question that offers no answer on some path', () => {
    const chart = structuredClone(CONDITIONAL);
    const node = chart.nodes.find((entry) => entry.id === 'heart-team');
    if (node?.kind === 'decision')
      node.branches[0] = { label: 'Intervention', to: 'intervention', onlyIf: [{ node: 'symptoms', answer: 'Yes' }] };
    const symptoms = chart.nodes.find((node) => node.id === 'symptoms');
    if (symptoms?.kind === 'decision') symptoms.branches.push({ label: 'Unknown', to: 'heart-team' });
    expect(checkFlowchart(chart)).toEqual([
      { path: ['nodes', 1, 'branches'], message: "question 'heart-team' offers no answer after the answers [2]" },
    ]);
  });
});

describe('flowchartLayout', () => {
  it('carries onlyIf conditions with the question text into the overview', () => {
    const [symptoms] = flowchartLayout(CONDITIONAL);
    const heartTeam = symptoms?.kind === 'node' ? symptoms.branches[0]?.chain[0] : undefined;
    const branches = heartTeam?.kind === 'node' ? heartTeam.branches : [];
    expect(branches.map((branch) => branch.onlyIf)).toEqual([undefined, [{ question: 'Symptoms?', answer: 'No' }]]);
  });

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
