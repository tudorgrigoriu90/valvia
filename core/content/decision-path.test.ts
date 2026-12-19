import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

/** Converging branches, a shared step and a shared outcome, plus a three-way question. */
const CHART: Flowchart = {
  start: 'patient',
  nodes: [
    { id: 'patient', kind: 'step', text: 'Patient', next: 'symptoms' },
    {
      id: 'symptoms',
      kind: 'decision',
      text: 'Symptoms?',
      branches: [
        { label: 'Yes', to: 'heart-team' },
        { label: 'No', to: 'lvef' },
      ],
    },
    {
      id: 'lvef',
      kind: 'decision',
      text: 'LVEF?',
      branches: [
        { label: '<50%', to: 'heart-team' },
        { label: '50–60%', to: 'follow-up' },
        { label: '>60%', to: 'follow-up' },
      ],
    },
    { id: 'heart-team', kind: 'step', text: 'Heart Team evaluation', next: 'intervention' },
    { id: 'intervention', kind: 'outcome', text: 'Intervention', recommendationClass: 'I' },
    { id: 'follow-up', kind: 'outcome', text: 'Follow-up' },
  ],
};

const ids = (answers: readonly number[]): string[] => walkPath(CHART, answers).steps.map((step) => step.node.id);

describe('walkPath', () => {
  it('shows only the root and the first question before any answer', () => {
    const path = walkPath(CHART, []);
    expect(path.steps.map((step) => [step.node.id, step.choice])).toEqual([
      ['patient', undefined],
      ['symptoms', undefined],
    ]);
    expect(path.complete).toBe(false);
    expect(path.answers).toEqual([]);
  });

  it('follows the chosen branch to the next question', () => {
    const path = walkPath(CHART, [1]);
    expect(path.steps.map((step) => [step.node.id, step.choice])).toEqual([
      ['patient', undefined],
      ['symptoms', 1],
      ['lvef', undefined],
    ]);
    expect(path.complete).toBe(false);
  });

  it('runs through informational steps to the terminal outcome', () => {
    const path = walkPath(CHART, [0]);
    expect(path.steps.map((step) => step.node.id)).toEqual(['patient', 'symptoms', 'heart-team', 'intervention']);
    expect(path.complete).toBe(true);
  });

  it('supports multiple-choice questions and converging branches', () => {
    expect(ids([1, 0])).toEqual(['patient', 'symptoms', 'lvef', 'heart-team', 'intervention']);
    expect(ids([1, 2])).toEqual(['patient', 'symptoms', 'lvef', 'follow-up']);
  });

  it('drops an answer that names no branch and every answer after it', () => {
    expect(walkPath(CHART, [5, 0]).answers).toEqual([]);
    expect(walkPath(CHART, [1, -1]).answers).toEqual([1]);
    expect(walkPath(CHART, [1, 0.5]).answers).toEqual([1]);
  });

  it('ignores answers left over once an outcome is reached', () => {
    const path = walkPath(CHART, [0, 1, 1]);
    expect(path.answers).toEqual([0]);
    expect(path.steps.at(-1)?.node.id).toBe('intervention');
  });

  it('ends at a step without a next node', () => {
    const chart: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'b' },
        { id: 'b', kind: 'step', text: 'B' },
      ],
    };
    expect(walkPath(chart, []).steps.map((step) => step.node.id)).toEqual(['a', 'b']);
    expect(walkPath(chart, []).complete).toBe(true);
  });

  it('refuses a graph that refers to an unknown node or loops', () => {
    expect(() => walkPath({ start: 'nowhere', nodes: [] }, [])).toThrow("unknown node 'nowhere'");
    const loop: Flowchart = {
      start: 'a',
      nodes: [
        { id: 'a', kind: 'step', text: 'A', next: 'b' },
        { id: 'b', kind: 'step', text: 'B', next: 'a' },
      ],
    };
    expect(() => walkPath(loop, [])).toThrow("loops back to 'a'");
  });
});

describe('choose', () => {
  it('records the answer to the open question', () => {
    expect(choose(CHART, [], 'symptoms', 1)).toEqual([1]);
    expect(choose(CHART, [1], 'lvef', 2)).toEqual([1, 2]);
  });

  it('changing an earlier answer drops every answer downstream of it', () => {
    expect(choose(CHART, [1, 2], 'symptoms', 0)).toEqual([0]);
    expect(ids(choose(CHART, [1, 2], 'symptoms', 0))).toEqual(['patient', 'symptoms', 'heart-team', 'intervention']);
  });

  it('re-choosing the same answer keeps the path as it is', () => {
    expect(choose(CHART, [1, 2], 'symptoms', 1)).toEqual([1, 2]);
    expect(choose(CHART, [1, 2], 'lvef', 2)).toEqual([1, 2]);
  });

  it('ignores a question that is not on the current path or a branch that does not exist', () => {
    expect(choose(CHART, [0], 'lvef', 0)).toEqual([0]);
    expect(choose(CHART, [], 'patient', 0)).toEqual([]);
    expect(choose(CHART, [1], 'lvef', 3)).toEqual([1]);
  });

  it('reset is choosing nothing: an empty answer list restores the first question', () => {
    expect(ids([])).toEqual(['patient', 'symptoms']);
  });
});

describe('everyPath', () => {
  it('lists every answer sequence with the end it reaches', () => {
    expect(everyPath(CHART)).toEqual([
      { answers: [0], end: 'intervention' },
      { answers: [1, 0], end: 'intervention' },
      { answers: [1, 1], end: 'follow-up' },
      { answers: [1, 2], end: 'follow-up' },
    ]);
  });
});

describe('ESC/EACTS 2025 Figure 11 (severe primary MR), checked against the guideline p4673', () => {
  const topic = parse(
    readFileSync(join(import.meta.dirname, '../../content/topics/primary-mr-intervention-thresholds.yaml'), 'utf8'),
  ) as { blocks: { id: string; flowchart?: Flowchart }[] };
  const figure = topic.blocks.find((block) => block.id === 'algorithm')?.flowchart;
  if (figure === undefined) throw new Error('Figure 11 flowchart missing');

  /** Every pathway of the source figure: Y/N answers in order → the box it ends in. */
  const PATHWAYS: [string, string][] = [
    ['Y Y Y', 'teer'],
    ['Y Y N', 'alternatives'],
    ['Y N', 'surgery-class-i'],
    ['N Y', 'surgery-class-i'],
    ['N N Y', 'surgery-class-i'],
    ['N N N Y', 'surgery-class-iia'],
    ['N N N N Y', 'surgical-repair'],
    ['N N N N N', 'watchful-waiting'],
  ];
  const toAnswers = (yn: string): number[] => yn.split(' ').map((a) => (a === 'Y' ? 0 : 1));

  it('is a valid graph whose branches are all Yes then No', () => {
    expect(checkFlowchart(figure)).toEqual([]);
    for (const node of figure.nodes) {
      if (node.kind === 'decision') expect(node.branches.map((branch) => branch.label)).toEqual(['Yes', 'No']);
    }
  });

  it('reaches exactly the pathways of the source figure, and every outcome box', () => {
    expect(
      everyPath(figure).map(({ answers, end }) => [answers.map((a) => (a === 0 ? 'Y' : 'N')).join(' '), end]),
    ).toEqual(PATHWAYS);
    const outcomes = figure.nodes.filter((node) => node.kind === 'outcome').map((node) => node.id);
    expect(new Set(PATHWAYS.map(([, end]) => end))).toEqual(new Set(outcomes));
  });

  it.each(PATHWAYS)('answers %s end at %s with the class printed in the figure', (yn, end) => {
    const path = walkPath(figure, toAnswers(yn));
    expect(path.complete).toBe(true);
    const last = path.steps.at(-1)?.node;
    expect(last?.id).toBe(end);
    const printed: Record<string, string | undefined> = {
      teer: 'IIa',
      alternatives: undefined,
      'surgery-class-i': 'I',
      'surgery-class-iia': 'IIa',
      'surgical-repair': 'IIa',
      'watchful-waiting': undefined,
    };
    expect(last?.recommendationClass).toBe(printed[end]);
  });
});
