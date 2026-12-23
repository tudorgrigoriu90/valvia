import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { choose, everyPath, explorePaths, parseBranchConditions, walkPath } from './decision-path';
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

describe('parseBranchConditions', () => {
  it('distinguishes absent metadata from a damaged guard', () => {
    expect(parseBranchConditions(undefined, false)).toBeUndefined();
    for (const value of [undefined, '', '{', '[]', '{}', 'null', '[null]', '[{"node":"symptoms","answer":"No"},{}]']) {
      expect(parseBranchConditions(value, true)).toEqual([]);
    }
    expect(parseBranchConditions('[{"node":"symptoms","answer":"No"}]', true)).toEqual([
      { node: 'symptoms', answer: 'No' },
    ]);
  });

  it('never offers an explicitly empty guard', () => {
    const chart = {
      ...CHART,
      nodes: CHART.nodes.map((node) =>
        node.id === 'symptoms' && node.kind === 'decision'
          ? {
              ...node,
              branches: node.branches.map((branch, index) => (index === 0 ? { ...branch, onlyIf: [] } : branch)),
            }
          : node,
      ),
    };
    expect(walkPath(chart, [0]).steps.at(-1)?.offered).toEqual([1]);
    expect(walkPath(chart, [0]).complete).toBe(false);
  });
});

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

/** Audit 01: after Heart Team, the surveillance branch is offered to asymptomatic patients only. */
const RESTRICTED: Flowchart = {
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
        { label: 'SAVR', to: 'savr' },
        { label: 'Asymptomatic patients only', to: 'surveillance', onlyIf: [{ node: 'symptoms', answer: 'No' }] },
      ],
    },
    { id: 'savr', kind: 'outcome', text: 'SAVR' },
    { id: 'surveillance', kind: 'outcome', text: 'Surveillance' },
  ],
};

describe('branches restricted with onlyIf', () => {
  it('offers the branch only when the named question was answered with that label', () => {
    expect(walkPath(RESTRICTED, [0]).steps.at(-1)?.offered).toEqual([0]);
    expect(walkPath(RESTRICTED, [1]).steps.at(-1)?.offered).toEqual([0, 1]);
  });

  it('treats an answer naming a branch that is not offered as unanswered', () => {
    const path = walkPath(RESTRICTED, [0, 1]);
    expect(path.answers).toEqual([0]);
    expect(path.complete).toBe(false);
    expect(choose(RESTRICTED, [0], 'heart-team', 1)).toEqual([0]);
  });

  it('never reaches the surveillance outcome after Symptoms = Yes', () => {
    expect(everyPath(RESTRICTED)).toEqual([
      { answers: [0, 0], end: 'savr' },
      { answers: [1, 0], end: 'savr' },
      { answers: [1, 1], end: 'surveillance' },
    ]);
  });

  it('changing the earlier answer drops the restricted outcome downstream', () => {
    const answers = choose(RESTRICTED, [1, 1], 'symptoms', 0);
    expect(answers).toEqual([0]);
    expect(walkPath(RESTRICTED, answers).steps.at(-1)?.offered).toEqual([0]);
  });

  it('reports a question left without any offered answer as a dead end', () => {
    const chart = structuredClone(RESTRICTED);
    const heartTeam = chart.nodes.find((node) => node.id === 'heart-team');
    if (heartTeam?.kind === 'decision')
      heartTeam.branches[0] = { label: 'SAVR', to: 'savr', onlyIf: [{ node: 'symptoms', answer: 'No' }] };
    expect(explorePaths(chart)).toEqual({
      paths: [
        { answers: [1, 0], end: 'savr' },
        { answers: [1, 1], end: 'surveillance' },
      ],
      deadEnds: [{ answers: [0], node: 'heart-team' }],
    });
  });
});

describe('ESC/EACTS 2025 Figure 7 (severe AS), audit 01', () => {
  const topic = parse(
    readFileSync(join(import.meta.dirname, '../../content/topics/asymptomatic-severe-as.yaml'), 'utf8'),
  ) as { blocks: { id: string; flowchart?: Flowchart }[] };
  const figure = topic.blocks.find((block) => block.id === 'algorithm')?.flowchart;
  if (figure === undefined) throw new Error('Figure 7 flowchart missing');
  const symptomatic = everyPath(figure).filter(({ answers }) => answers[0] === 0 && answers[1] === 0);
  const asymptomatic = everyPath(figure).filter(({ answers }) => answers[0] === 0 && answers[1] === 1);

  it('is a valid graph', () => {
    expect(checkFlowchart(figure)).toEqual([]);
  });

  it('never ends a path that starts with symptoms present in asymptomatic surveillance', () => {
    expect(symptomatic.length).toBeGreaterThan(0);
    expect(symptomatic.some(({ end }) => end === 'surveillance')).toBe(false);
    expect(symptomatic.some(({ end }) => end === 'savr-or-tavi')).toBe(true);
  });

  it('withholds the Heart Team surveillance branch for otherwise unexplained LVEF <50%', () => {
    const lowEf = asymptomatic.filter(({ answers }) => answers[2] === 0);
    expect(lowEf.length).toBeGreaterThan(0);
    expect(lowEf.some(({ end }) => end === 'surveillance')).toBe(false);
    expect(lowEf.some(({ end }) => end === 'surveillance-unresolved')).toBe(true);
    expect(asymptomatic.some(({ end }) => end === 'surveillance')).toBe(true);
  });
});

describe('ESC 2025 Figure 12 (cardiac tamponade), audit 02', () => {
  const topic = parse(
    readFileSync(join(import.meta.dirname, '../../content/topics/cardiac-tamponade.yaml'), 'utf8'),
  ) as {
    blocks: { id: string; flowchart?: Flowchart }[];
  };
  const figure = topic.blocks.find((block) => block.id === 'esc-management')?.flowchart;
  if (figure === undefined) throw new Error('Figure 12 flowchart missing');
  const labels = (answers: number[]): string[] =>
    walkPath(figure, answers).steps.flatMap((step) =>
      step.node.kind === 'decision' && step.choice !== undefined ? [step.node.branches[step.choice]?.label ?? ''] : [],
    );

  it('is a valid graph', () => {
    expect(checkFlowchart(figure)).toEqual([]);
  });

  it('defers drainage only for a stable patient with fewer than 6 points', () => {
    const deferred = everyPath(figure).filter(({ end }) => end === 'postpone');
    expect(deferred.map(({ answers }) => labels(answers))).toEqual([
      [
        'Yes, stable',
        'No, assessed and not suspected',
        'No, assessed and not suspected',
        'Less than 6 points',
        'Yes, established',
      ],
    ]);
  });

  it('ends unstable or unknown status, the 6-point boundary and a missing score in a safe stop', () => {
    const stops = everyPath(figure).filter(({ end }) => ['unstable', 'boundary', 'no-score'].includes(end));
    expect(stops.map(({ answers }) => labels(answers))).toEqual([
      [
        'Yes, stable',
        'No, assessed and not suspected',
        'No, assessed and not suspected',
        'Exactly 6 points, or more than 6 points from one category only',
      ],
      ['Yes, stable', 'No, assessed and not suspected', 'No, assessed and not suspected', 'Score not established'],
      ['No, or not known'],
    ]);
  });
});

describe('ESC/EACTS 2025 Figure 5 (aortic regurgitation), audit 04', () => {
  const topic = parse(
    readFileSync(
      join(import.meta.dirname, '../../content/topics/aortic-regurgitation-intervention-thresholds.yaml'),
      'utf8',
    ),
  ) as { blocks: { id: string; flowchart?: Flowchart }[] };
  const figure = topic.blocks.find((block) => block.id === 'algorithm')?.flowchart;
  if (figure === undefined) throw new Error('Figure 5 flowchart missing');
  const nodesOf = (answers: number[]): string[] => walkPath(figure, answers).steps.map((step) => step.node.id);

  it('is a valid graph', () => {
    expect(checkFlowchart(figure)).toEqual([]);
  });

  it('reaches the Class IIb surgery and the repair question only after low surgical risk', () => {
    const iib = everyPath(figure).filter(({ answers }) => nodesOf(answers).includes('surgery-class-iib'));
    expect(iib.length).toBeGreaterThan(0);
    for (const { answers } of iib) {
      const nodes = nodesOf(answers);
      expect(nodes.slice(nodes.indexOf('lv-early'), nodes.indexOf('surgery-class-iib'))).toEqual([
        'lv-early',
        'low-risk',
      ]);
    }
  });

  it('stops without a recommendation when low surgical risk is not established', () => {
    const stops = everyPath(figure).filter(({ end }) => end === 'not-low-risk');
    expect(stops.map(({ answers }) => nodesOf(answers).slice(-3))).toEqual([['lv-early', 'low-risk', 'not-low-risk']]);
  });
});

describe('ASE 2024 Figure 13 (elevated prosthetic aortic jet velocity), audit 08', () => {
  const figure = figureOf('prosthetic-aortic-valve-obstruction-grading', 'algorithm');
  const labelsOf = (id: string): string[] => {
    const node = figure.nodes.find((entry) => entry.id === id);
    return node?.kind === 'decision' ? node.branches.map((branch) => branch.label) : [];
  };

  it('every question offers a route for boundary, discordant or unavailable values that ends in a safe stop', () => {
    expect(checkFlowchart(figure)).toEqual([]);
    for (const id of ['contour', 'dvi-early', 'dvi-late']) {
      const node = figure.nodes.find((entry) => entry.id === id);
      const stops =
        node?.kind === 'decision' ? node.branches.map((branch) => figure.nodes.find((n) => n.id === branch.to)) : [];
      expect(stops.some((target) => target?.kind === 'outcome' && target.stop === true)).toBe(true);
    }
  });

  it('covers both DVI extremes on each contour and the AT/ET boundary values', () => {
    expect(labelsOf('contour').at(-1)).toMatch(/AT 100 ms or AT\/ET 0\.37/);
    expect(labelsOf('dvi-early').at(-1)).toMatch(/<0\.25/);
    expect(labelsOf('dvi-late').at(-1)).toMatch(/≥0\.30/);
    for (const id of ['dvi-early', 'dvi-late']) expect(labelsOf(id).at(-1)).toMatch(/0\.295/);
  });
});

describe('ESC 2023 IE Figures 5 and 6: imaging after definite IE, audit 14', () => {
  for (const block of ['nve-algorithm', 'pve-algorithm']) {
    const figure = figureOf('endocarditis-diagnostic-criteria', block);
    const nodesOf = (answers: number[]): string[] => walkPath(figure, answers).steps.map((step) => step.node.id);

    it(`${block}: the cardiac and the extracardiac indication are asked separately and can both apply`, () => {
      expect(checkFlowchart(figure)).toEqual([]);
      const afterDefinite = everyPath(figure)
        .filter(({ answers }) => answers[0] === 0)
        .map(({ answers }) => nodesOf(answers).slice(nodesOf(answers).indexOf('definite')));
      expect(afterDefinite).toEqual([
        ['definite', 'cardiac-cta', 'extracardiac', 'imaging-symptoms'],
        ['definite', 'cardiac-cta', 'extracardiac', 'imaging-no-symptoms'],
        ['definite', 'extracardiac', 'imaging-symptoms'],
        ['definite', 'extracardiac', 'imaging-no-symptoms'],
      ]);
    });
  }
});

describe('ESC/EACTS 2025 Figure 11 (severe primary MR), checked against the guideline p4673', () => {
  const topic = parse(
    readFileSync(join(import.meta.dirname, '../../content/topics/primary-mr-intervention-thresholds.yaml'), 'utf8'),
  ) as { blocks: { id: string; flowchart?: Flowchart }[] };
  const figure = topic.blocks.find((block) => block.id === 'algorithm')?.flowchart;
  if (figure === undefined) throw new Error('Figure 11 flowchart missing');

  const plan = 'No independent cardiac surgery planned (including catheter-only treatment)';
  const lower = 'Reliable resting SPAP ≤50 mmHg';
  const higher = 'Confirmed resting SPAP >50 mmHg';
  const unknown = 'Unconfirmed or unreliable pressure / competing cause unresolved';
  const af = 'Yes — AF attributable to MR confirmed';
  const pressure = 'Yes — confirmed resting SPAP >50 mmHg';
  const absent = 'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg';
  const afUnknown = 'AF attribution unknown; reliable resting SPAP ≤50 mmHg';
  const conflict = 'No (conflicting earlier answer: AF absent and resting SPAP ≤50 mmHg)';
  const unrelated = 'No: AF unrelated to MR, resting SPAP ≤50 mmHg';
  const base = ['Established chronic and stable', plan];
  const asymptomatic = [...base, 'No', 'No'];

  const PATHWAYS: [string[], string, string | undefined][] = [
    [[...base, 'Yes', 'Yes', 'Yes'], 'teer', 'IIa'],
    [[...base, 'Yes', 'Yes', 'No'], 'alternatives', undefined],
    [[...base, 'Yes', 'No'], 'surgery-class-i', 'I'],
    [[...base, 'No', 'Yes'], 'surgery-class-i', 'I'],
    [[...asymptomatic, lower, 'Yes', 'Yes'], 'repair-class-i', 'I'],
    [[...asymptomatic, higher, 'Yes', 'No', pressure], 'surgery-class-iia', 'IIa'],
    [[...asymptomatic, lower, 'Yes', 'No', conflict], 'marker-conflict', undefined],
    [[...asymptomatic, lower, 'Yes', 'No', unrelated], 'marker-review', undefined],
    [
      [...asymptomatic, lower, 'Yes', 'No', 'AF attribution uncertain; prior repair eligibility not established'],
      'marker-review',
      undefined,
    ],
    [[...asymptomatic, lower, 'No', af], 'surgery-class-iia', 'IIa'],
    [[...asymptomatic, higher, 'No', pressure], 'surgery-class-iia', 'IIa'],
    [[...asymptomatic, lower, 'No', absent, 'Yes', 'Yes'], 'surgical-repair', 'IIa'],
    [[...asymptomatic, lower, 'No', absent, 'Yes', 'No'], 'la-not-eligible', undefined],
    [[...asymptomatic, lower, 'No', absent, 'No'], 'watchful-waiting', undefined],
    [[...asymptomatic, lower, 'No', absent, 'Not established'], 'marker-review', undefined],
    [[...asymptomatic, lower, 'No', afUnknown, 'Yes', 'Yes'], 'surgical-repair', 'IIa'],
    [[...asymptomatic, lower, 'No', afUnknown, 'Yes', 'No'], 'la-not-eligible', undefined],
    [[...asymptomatic, lower, 'No', afUnknown, 'No'], 'marker-review', undefined],
    [
      [...asymptomatic, unknown, 'No', 'Pressure unconfirmed; qualifying AF not established', 'Not established'],
      'marker-review',
      undefined,
    ],
  ];
  const route = (labels: string[]) => {
    let answers: number[] = [];
    for (const label of labels) {
      const current = walkPath(figure, answers).current;
      if (current.kind !== 'decision') throw new Error('No decision available for ' + label);
      const slot = current.branches.findIndex((branch) => branch.label === label);
      if (slot < 0) throw new Error('Missing answer ' + label + ' at ' + current.id);
      answers = choose(figure, answers, current.id, slot);
    }
    return walkPath(figure, answers);
  };

  it('is valid and isolates AF attribution and independently confirmed resting pressure', () => {
    expect(checkFlowchart(figure)).toEqual([]);
    const afSpap = figure.nodes.find((node) => node.id === 'af-spap');
    expect(afSpap).toMatchObject({ kind: 'decision', text: 'AF secondary to MR or SPAP at rest >50 mmHg?' });
    expect(figure.nodes.find((node) => node.id === 'three-of')?.items).toContain('AF');
    const unresolved = route([...asymptomatic, unknown, 'No']);
    expect(unresolved.current.kind).toBe('decision');
    if (unresolved.current.kind !== 'decision') throw new Error('expected decision');
    expect(
      unresolved.steps
        .at(-1)
        ?.offered?.map((i) => unresolved.current.kind === 'decision' && unresolved.current.branches[i]?.label),
    ).not.toContain(pressure);
  });
  it('contains every logically contradictory pair of aggregate marker answers over all 16 Boolean combinations', () => {
    for (let mask = 0; mask < 16; mask += 1) {
      const markers = [1, 2, 4, 8].map((bit) => (mask & bit) !== 0);
      const atLeastThree = markers.filter(Boolean).length >= 3;
      const afSpap = markers.slice(0, 2).some(Boolean);
      if (atLeastThree) {
        expect(afSpap).toBe(true);
        expect(route([...asymptomatic, lower, 'Yes', 'No', conflict]).current.id).toBe('marker-conflict');
        expect(route([...asymptomatic, lower, 'Yes', 'No', unrelated]).current.id).toBe('marker-review');
      } else if (!afSpap) {
        expect(route([...asymptomatic, lower, 'No', absent]).current.id).toBe('la-dilatation');
      }
    }
  });
  it('gives three-marker Class I repair only after acuity, functional status, pressure and low-risk durability gates', () => {
    const classI = everyPath(figure).filter(({ end }) => end === 'repair-class-i');
    expect(classI).toHaveLength(3);
    for (const { answers } of classI) {
      expect(walkPath(figure, answers).steps.map((step) => step.node.id)).toEqual([
        'patient',
        'acuity',
        'operation-plan',
        'symptoms',
        'lv',
        'spap-confidence',
        'three-of',
        'three-of-eligible',
        'repair-class-i',
      ]);
      expect(answers.at(-1)).toBe(0);
    }
  });
  it('reaches every declared outcome and never recommends an elective procedure in acute/uncertain disease', () => {
    const paths = everyPath(figure);
    const outcomes = figure.nodes.filter((node) => node.kind === 'outcome').map((node) => node.id);
    expect(new Set(paths.map(({ end }) => end))).toEqual(new Set(outcomes));
    for (const { answers, end } of paths) {
      if (answers[0] !== 0) {
        expect(['acute-review', 'acuity-review']).toContain(end);
        expect(walkPath(figure, answers).current.recommendationClass).toBeUndefined();
      }
    }
  });
  it.each(PATHWAYS)('answers %j end at %s with the class printed in the figure', (labels, end, recommendation) => {
    const path = route(labels);
    expect(path.complete).toBe(true);
    expect(path.current.id).toBe(end);
    expect(path.current.recommendationClass).toBe(recommendation);
  });
});

/** Reads one redrawn algorithm from the content tree. */
function figureOf(topicId: string, blockId: string): Flowchart {
  const topic = parse(readFileSync(join(import.meta.dirname, `../../content/topics/${topicId}.yaml`), 'utf8')) as {
    blocks: { id: string; flowchart?: Flowchart }[];
  };
  const flowchart = topic.blocks.find((block) => block.id === blockId)?.flowchart;
  if (flowchart === undefined) throw new Error(`${topicId}#${blockId} has no flowchart`);
  return flowchart;
}

/** Pathways as answer labels joined by ' / ', mapped to the node they end at. */
function pathwayTable(flowchart: Flowchart): [string, string][] {
  return everyPath(flowchart).map(({ answers, end }) => {
    const labels = walkPath(flowchart, answers).steps.flatMap((step) =>
      step.node.kind === 'decision' && step.choice !== undefined ? [step.node.branches[step.choice]?.label ?? '?'] : [],
    );
    return [labels.join(' / '), end];
  });
}

describe('ASE 2025 Figure 3 (mean LAP in sinus rhythm), checked against the guideline p554', () => {
  const figure = figureOf('diastolic-dysfunction-grading', 'lap-algorithm');
  const OTHER = 'Increased TR/PASP only, increased E/e′ only, or any 2 abnormal';

  it('is a valid graph that keeps the source exclusions', () => {
    expect(checkFlowchart(figure)).toEqual([]);
    expect(figure.appliesTo).toEqual([
      'Patients in sinus rhythm in adult outpatient or non-operative acute hospital care.',
    ]);
    expect(figure.exclusions).toHaveLength(8);
    expect(figure.exclusions?.[0]).toContain('normal pregnancy and intraoperative assessment');
  });

  it('retains the source pathways with separate applicability and integration safeguards', () => {
    const setting = 'Adult outpatient or non-operative acute hospital assessment / ';
    const prefix = setting + 'General pathway applicable with reliable measurements / ';
    const safePaths: [string, string][] = [
      ['All normal / Concordant with normal diastolic function', 'normal-df'],
      ['All normal / Discordant diagnostic markers or uncertain assessment', 'normal-lap-discordant'],
      ['Reduced e′ only / ≤0.8', 'grade-1'],
      ['Reduced e′ only / >0.8 / ≥1 present / <2', 'grade-2'],
      ['Reduced e′ only / >0.8 / ≥1 present / ≥2', 'grade-3'],
      ['Reduced e′ only / >0.8 / ≥1 present / E/A unreliable or unavailable', 'no-grade'],
      ['Reduced e′ only / >0.8 / None present', 'normal-lap'],
      ['Reduced e′ only / >0.8 / None available or reliable', 'supplemental'],
      ['Reduced e′ only / E/A unreliable or unavailable', 'special-population'],
      [`${OTHER} / ≥1 present / <2`, 'grade-2'],
      [`${OTHER} / ≥1 present / ≥2`, 'grade-3'],
      [`${OTHER} / ≥1 present / E/A unreliable or unavailable`, 'no-grade'],
      [`${OTHER} / None present`, 'normal-lap'],
      [`${OTHER} / None available or reliable`, 'supplemental'],
      ['All 3 abnormal / <2', 'grade-2'],
      ['All 3 abnormal / ≥2', 'grade-3'],
      ['All 3 abnormal / E/A unreliable or unavailable', 'no-grade'],
      ['Missing or unreliable data', 'special-population'],
    ];
    expect(pathwayTable(figure)).toEqual([
      ...safePaths.map(([path, end]) => [prefix + path, end]),
      [setting + 'Special population or unreliable measurements', 'special-population'],
      [setting + 'Applicability or measurement reliability uncertain', 'special-population'],
      ['Normal pregnancy', 'outside-setting'],
      ['Intraoperative assessment', 'outside-setting'],
      ['Child or uncertain applicability', 'outside-setting'],
    ]);
  });

  it('keeps the printed thresholds and operators of the three main variables', () => {
    const assess = figure.nodes.find((node) => node.id === 'assess');
    expect(assess?.items).toEqual([
      'Reduced e′ velocity: septal ≤6 or lateral ≤7 or average ≤6.5 cm/s',
      'Increased E/e′: septal ≥15 or lateral ≥13 or average ≥14',
      'Increased TR velocity ≥2.8 m/s or PASP ≥35 mmHg',
    ]);
  });
});

describe('ASE 2025 Figure 9 (HFpEF diagnosis), checked against the guideline p564', () => {
  const figure = figureOf('hfpef-diagnosis', 'hfpef-algorithm');

  it('requires an eligible clinical population and separates rest-only from exercise haemodynamics', () => {
    expect(checkFlowchart(figure)).toEqual([]);
    const setting = 'Adult outpatient or non-operative acute hospital assessment / ';
    const prefix = setting + 'Yes / Yes / Assessment complete and no alternative diagnosis explains the findings / ';
    const normal = 'Dyspnoea with LAP normal by rest echo';
    const indeterminate = 'LAP indeterminate by rest echo';
    const pressure = 'Rest PCWP ≤15 mmHg and exercise PCWP <25 mmHg on adequate exercise';
    const rhc = (from: string): [string, string][] => [
      [`${from} / Rest PCWP >15 mmHg`, 'hfpef'],
      [`${from} / PCWP ≥25 mmHg on adequate exercise`, 'hfpef'],
      [
        `${from} / ${pressure} / Concordant interpretable supine assessment with PCWP/CO slope ≤2 and no other discordant findings`,
        'non-cardiac',
      ],
      [`${from} / ${pressure} / PCWP/CO slope >2 mmHg·min/L or other discordant findings`, 'rhc-discordant'],
      [`${from} / ${pressure} / Slope unavailable or unreliable or protocol not comparable`, 'no-result'],
      [`${from} / Rest PCWP ≤15 mmHg without adequate exercise haemodynamics`, 'rest-only'],
      [`${from} / Not performed, inadequate or unresolved`, 'no-result'],
      [`${from} / Discordant pressure–flow or other haemodynamic results`, 'rhc-discordant'],
    ];
    const exercise = (from: string): [string, string][] => [
      [
        `${from} / Reliable definite-positive exercise echo: (average E/e′ ≥14 or septal E/e′ ≥15) and TRV >3.2 m/s`,
        'hfpef',
      ],
      [
        `${from} / Reliable normal exercise echo: average (or septal) E/e′ <10 and TRV <2.8 m/s on an adequate study`,
        'non-cardiac',
      ],
      ...rhc(`${from} / Source boundary: TRV exactly 3.20 m/s with raised E/e′ criterion`),
      ...rhc(`${from} / Exercise echo inconclusive`),
      ...rhc(`${from} / RHC instead of exercise echo`),
      [`${from} / Not performed or result not available`, 'no-result'],
    ];
    const eligiblePaths: [string, string][] = [
      ['LAP elevated', 'hfpef-rest-sinus'],
      ...exercise(normal),
      ...exercise(indeterminate),
      ['Not assessed or unreliable', 'incomplete-workup'],
    ];
    expect(pathwayTable(figure)).toEqual([
      ...eligiblePaths.map(([path, end]) => [prefix + 'Sinus rhythm — Figure 3 applicable / ' + path, end]),
      ...exercise('Atrial fibrillation — Figure 8 applicable / 0–1').map(([path, end]) => [prefix + path, end]),
      ...exercise('Atrial fibrillation — Figure 8 applicable / 2 / None').map(([path, end]) => [prefix + path, end]),
      ...exercise('Atrial fibrillation — Figure 8 applicable / 2 / One').map(([path, end]) => [prefix + path, end]),
      [prefix + 'Atrial fibrillation — Figure 8 applicable / 2 / Two or three', 'hfpef-rest-af'],
      ...exercise('Atrial fibrillation — Figure 8 applicable / 2 / Incomplete or unreliable').map(([path, end]) => [
        prefix + path,
        end,
      ]),
      [prefix + 'Atrial fibrillation — Figure 8 applicable / 3–4', 'hfpef-rest-af'],
      ...exercise('Atrial fibrillation — Figure 8 applicable / Incomplete or unreliable').map(([path, end]) => [
        prefix + path,
        end,
      ]),
      [prefix + 'Other excluded population or uncertain applicable method', 'method-unresolved'],
      [setting + 'Yes / Yes / Alternative cause identified', 'alternative-cause'],
      [setting + 'Yes / Yes / Assessment incomplete or uncertain', 'incomplete-workup'],
      [setting + 'Yes / No, LVEF <50%', 'outside-population'],
      [setting + 'Yes / Unknown or unreliable LVEF', 'incomplete-workup'],
      [setting + 'No', 'outside-population'],
      [setting + 'Uncertain or not assessed', 'incomplete-workup'],
      ['Normal pregnancy, intraoperative assessment or child', 'outside-setting'],
      ['Clinical setting uncertain', 'outside-setting'],
    ]);
  });
});

describe('ASE 2017 native regurgitation integration algorithms, checked against the guideline', () => {
  const INDETERMINATE = 'Poor TTE quality, low confidence in the Doppler parameters, or discordant data';

  it.each([
    ['MR, Figure 18 (p333)', 'primary-mr-severity-grading', 'MR', 'EROA <0.2 cm², RVol <30 mL, RF <30% (MR grade I)'],
    [
      'AR, Figure 25 (p344)',
      'aortic-regurgitation-severity-grading',
      'AR',
      'RVol <30 mL, RF <30%, EROA <0.1 cm² (AR grade I)',
    ],
  ])(
    '%s: specific criteria, quantitation with grade III resolved by severe criteria, indeterminate',
    (_, topic, valve, gradeOne) => {
      const figure = figureOf(topic, 'algorithm');
      expect(checkFlowchart(figure)).toEqual([]);
      const table = pathwayTable(figure);
      // Every candidate grade now requires an explicit evidence check. An opposite specific-criteria
      // answer cannot use the concordant shortcut; unresolved conflicts stop at indeterminate.
      expect(table).toHaveLength(53);
      expect(table.find(([path]) => path === 'Yes or uncertain')?.[1]).toBe('acute-assessment');
      const unresolved = 'Conflict unresolved, data incomplete or reliability uncertain';
      const reconciled = (grade: string) =>
        `Discordance explained; the remaining reliable evidence supports ${grade} ${valve}`;
      const confirmed = (grade: string) => `Concordant evidence supports ${grade} ${valve}`;
      const candidate = (grade: string, prefix: string) =>
        table.filter(
          ([path]) =>
            path.includes(prefix) &&
            (path.endsWith(reconciled(grade)) || path.includes(confirmed(grade)) || path.endsWith(unresolved)),
        );
      const contradictoryGradeOne = candidate('mild', `Yes, severe / 2–3 criteria / ${gradeOne}`);
      expect(contradictoryGradeOne.map(([, end]) => end)).toEqual(['mild', 'indeterminate']);
      expect(contradictoryGradeOne.some(([path]) => path.includes(confirmed('mild')))).toBe(false);
      const oppositeGradeFour = table.filter(
        ([path]) => path.includes('Yes, mild / 2–3 criteria') && path.includes('grade IV)'),
      );
      expect(oppositeGradeFour.map(([, end]) => end)).toEqual(['severe', 'indeterminate']);
      expect(oppositeGradeFour.some(([path]) => path.includes(confirmed('severe')))).toBe(false);
      expect(table.filter(([path]) => path.endsWith(unresolved)).every(([, end]) => end === 'indeterminate')).toBe(
        true,
      );
      expect(table.filter(([path]) => path.endsWith(INDETERMINATE)).every(([, end]) => end === 'indeterminate')).toBe(
        true,
      );
      for (const [path, end] of table) {
        if (['mild', 'moderate', 'severe'].includes(end)) {
          expect(path.includes(confirmed(end)) || path.endsWith(reconciled(end))).toBe(true);
        }
      }
      expect(
        table.some(([path, end]) => end === 'mild' && path.includes('≥4 criteria') && path.includes(confirmed('mild'))),
      ).toBe(true);
      expect(
        table.some(
          ([path, end]) => end === 'severe' && path.includes('≥4 criteria') && path.includes(confirmed('severe')),
        ),
      ).toBe(true);
      expect(
        table.some(
          ([path, end]) =>
            end === 'moderate' && path.includes('grade III) / No') && path.includes(confirmed('moderate')),
        ),
      ).toBe(true);
      expect(
        table.some(
          ([path, end]) => end === 'severe' && path.includes('grade III) / Yes') && path.includes(confirmed('severe')),
        ),
      ).toBe(true);
      expect(new Set(table.map(([, end]) => end))).toEqual(
        new Set(['mild', 'moderate', 'severe', 'indeterminate', 'acute-assessment']),
      );
      expect(figure.nodes.find((node) => node.id === 'indeterminate')?.text).toBe(`Indeterminate ${valve}`);
    },
  );

  it('TR, Figure 31 (p352): direct mild or severe, otherwise VC and PISA quantitation', () => {
    const figure = figureOf('tr-severity-grading', 'algorithm');
    expect(checkFlowchart(figure)).toEqual([]);
    expect(pathwayTable(figure)).toEqual([
      ['Yes, mild', 'mild'],
      [
        'No: minority of criteria or intermediate values (TR probably moderate) / VC width <0.3 cm, EROA <0.2 cm², RVol <30 mL',
        'mild',
      ],
      [
        'No: minority of criteria or intermediate values (TR probably moderate) / VC width 0.3–0.69 cm, EROA 0.2–0.4 cm², RVol 30–44 mL',
        'moderate',
      ],
      [
        'No: minority of criteria or intermediate values (TR probably moderate) / VC width ≥0.7 cm, EROA >0.4 cm², RVol ≥45 mL',
        'severe',
      ],
      [`No: minority of criteria or intermediate values (TR probably moderate) / ${INDETERMINATE}`, 'indeterminate'],
      ['Yes, severe', 'severe'],
      [INDETERMINATE, 'indeterminate'],
    ]);
  });

  it('PR, Figure 35 (p359): direct mild or severe, otherwise RF', () => {
    const figure = figureOf('pulmonary-regurgitation-grading', 'algorithm');
    const other = 'No: minority of criteria or intermediate values (PR probably moderate)';
    const poor = 'Poor TTE quality or parameters discordant with clinical data';
    expect(checkFlowchart(figure)).toEqual([]);
    const native = 'Yes, native valve and appropriate anatomy';
    expect(pathwayTable(figure)).toEqual([
      [`${native} / Yes, mild`, 'mild'],
      [`${native} / ${other} / RF <20%`, 'mild'],
      [`${native} / ${other} / RF 20–40%`, 'moderate'],
      [`${native} / ${other} / RF >40%`, 'severe'],
      [`${native} / ${other} / ${poor}`, 'indeterminate'],
      [`${native} / Yes, severe`, 'severe'],
      [`${native} / Short PHT or early termination with uncertain corroboration`, 'indeterminate'],
      [`${native} / ${poor}`, 'indeterminate'],
      ['Prosthetic valve', 'prosthetic-context'],
      ['Repaired RVOT or uncertain valve/anatomy', 'congenital-context'],
    ]);
  });
});
