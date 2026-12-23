import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

interface Topic {
  status: string;
  blocks: { id: string; flowchart?: Flowchart }[];
}

function readTopic(id: string): Topic {
  return parse(readFileSync(join(import.meta.dirname, `../../content/topics/${id}.yaml`), 'utf8')) as Topic;
}

function flowchartOf(topic: ReturnType<typeof readTopic>): Flowchart {
  const flowchart = topic.blocks.find((block) => block.id === 'algorithm')?.flowchart;
  if (!flowchart) throw new Error('Missing algorithm');
  return flowchart;
}

function route(flowchart: Flowchart, labels: string[]) {
  let answers: number[] = flowchart === MR_FLOW ? [0, 0] : [0];
  for (const label of labels) {
    const current = walkPath(flowchart, answers).current;
    if (current.kind !== 'decision') throw new Error(`No decision available for answer ${label}`);
    const slot = current.branches.findIndex((branch) => branch.label === label);
    if (slot < 0) throw new Error(`No answer ${label} for ${current.id}`);
    answers = choose(flowchart, answers, current.id, slot);
  }
  return walkPath(flowchart, answers);
}

const AR = readTopic('aortic-regurgitation-intervention-thresholds');
const MR = readTopic('primary-mr-intervention-thresholds');
const AR_FLOW = flowchartOf(AR);
const MR_FLOW = flowchartOf(MR);
const NO_ROOT = 'No — assessed, no independent indication';
const INELIGIBLE = 'No — Heart Team confirms ineligibility';
const PRESSURE_LOW = 'Reliable resting SPAP ≤50 mmHg';
const PRESSURE_HIGH = 'Confirmed resting SPAP >50 mmHg';
const AF_NOT_QUALIFYING = 'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg';

describe('pre-MVP A05 – AF attribution in primary MR', () => {
  it('uses the Table 6 scope on the isolated Class IIa route, not on the three-marker Class I rule', () => {
    expect(MR.status).toBe('published');
    expect(checkFlowchart(MR_FLOW)).toEqual([]);
    const af = MR_FLOW.nodes.find((node) => node.id === 'af-spap');
    expect(af?.text).toBe('AF secondary to MR or SPAP at rest >50 mmHg?');
    expect(af?.detail).toContain('SPAP of exactly 50 mmHg does not qualify');
    expect(MR_FLOW.nodes.find((node) => node.id === 'three-of')?.items).toContain('AF');
  });

  it.each([
    [
      'AF secondary to MR; resting SPAP 38 mmHg',
      PRESSURE_LOW,
      ['Yes — AF attributable to MR confirmed'],
      'surgery-class-iia',
    ],
    ['Longstanding unrelated AF; resting SPAP 38 mmHg', PRESSURE_LOW, [AF_NOT_QUALIFYING, 'No'], 'watchful-waiting'],
    [
      'Uncertain AF attribution; resting SPAP 38 mmHg',
      PRESSURE_LOW,
      ['AF attribution unknown; reliable resting SPAP ≤50 mmHg', 'No'],
      'marker-review',
    ],
    ['No AF; resting SPAP 51 mmHg', PRESSURE_HIGH, ['Yes — confirmed resting SPAP >50 mmHg'], 'surgery-class-iia'],
    ['No AF; resting SPAP 50 mmHg', PRESSURE_LOW, [AF_NOT_QUALIFYING, 'No'], 'watchful-waiting'],
    [
      'Uncertain AF attribution, but an independent eligible LA criterion is present',
      PRESSURE_LOW,
      ['AF attribution unknown; reliable resting SPAP ≤50 mmHg', 'Yes', 'Yes'],
      'surgical-repair',
    ],
  ])('%s follows %j to %s', (_, pressure, steps, end) => {
    const outcome = route(MR_FLOW, ['No', 'No', pressure, 'No', ...steps]);
    expect(outcome.complete).toBe(true);
    expect(outcome.current.id).toBe(end);
  });
});

describe('pre-MVP A06 – TAVI eligibility in severe AR', () => {
  it('requires confirmed Heart Team ineligibility and anatomy on every TAVI path', () => {
    expect(AR.status).toBe('published');
    expect(checkFlowchart(AR_FLOW)).toEqual([]);
    const paths = everyPath(AR_FLOW).filter(({ end }) => end === 'tavi');
    expect(paths).toHaveLength(2); // symptoms at rest or unmasked with exercise
    for (const { answers } of paths) {
      const p = walkPath(AR_FLOW, answers);
      expect(answers[0]).toBe(0);
      expect(p.steps.find((step) => step.node.id === 'eligible')?.choice).toBe(1);
      expect(p.steps.find((step) => step.node.id === 'tavi-anatomy')?.choice).toBe(0);
    }
    const path = paths[0];
    if (!path) throw new Error('Missing TAVI path');
    const tavi = walkPath(AR_FLOW, path.answers).current;
    expect(tavi).toMatchObject({ text: 'TAVI may be considered', recommendationClass: 'IIb' });
    expect(tavi.detail).toContain('experienced centre');
    expect(tavi.detail).toContain('suitable anatomy');
  });

  it.each([
    ['Yes', 'tavi'],
    ['No', 'tavi-not-suitable'],
    ['Not assessed or uncertain', 'tavi-anatomy-review'],
  ])('anatomy %s ends at %s', (answer, end) => {
    const outcome = route(AR_FLOW, [
      NO_ROOT,
      'Yes',
      'None of the three operations planned (including catheter-only)',
      'Yes',
      INELIGIBLE,
      answer,
    ]);
    expect(outcome.current.id).toBe(end);
    if (answer !== 'Yes') expect(outcome.current).toMatchObject({ stop: true });
  });

  it('never sends uncertain surgical eligibility to TAVI', () => {
    const outcome = route(AR_FLOW, [
      NO_ROOT,
      'Yes',
      'None of the three operations planned (including catheter-only)',
      'Yes',
      'Not established',
    ]);
    expect(outcome.current).toMatchObject({ id: 'surgical-eligibility-review', stop: true });
  });

  it('keeps the existing asymptomatic low-risk Class IIb surgery independent', () => {
    const result = route(AR_FLOW, [
      NO_ROOT,
      'Yes',
      'None of the three operations planned (including catheter-only)',
      'No',
      'No',
      'Yes',
      'Yes',
    ]);
    expect(result.steps.some((step) => step.node.id === 'surgery-class-iib')).toBe(true);
    expect(result.current.id).toBe('valve-repair-candidate');
  });
});

describe('pre-MVP A07 – root surgical indication and valve preservation', () => {
  it('never selects a root procedure without an independent indication', () => {
    expect(route(AR_FLOW, ['Not established or uncertain']).current).toMatchObject({
      id: 'root-indication-review',
      stop: true,
    });
    expect(route(AR_FLOW, [NO_ROOT, 'No', 'No']).current.id).toBe('follow-up');
    for (const { answers } of everyPath(AR_FLOW).filter(({ end }) => end.startsWith('vsarr'))) {
      expect(answers.slice(0, 2)).toEqual([0, 0]);
      expect(answers.at(-1)).toBe(0);
    }
    const root = AR_FLOW.nodes.find((node) => node.id === 'root');
    expect(root?.detail).toContain('not an isolated root-surgery indication');
  });

  it.each([
    ['No', 'Yes', 'vsarr'],
    ['No', 'No', 'root-technique-review'],
    ['No', 'Not established', 'root-technique-review'],
    ['Yes', 'Yes', 'vsarr-av-repair'],
    ['Yes', 'No', 'root-technique-review'],
    ['Yes', 'Not established', 'root-technique-review'],
  ])('significant AR %s, preservation suitability %s ends at %s', (ar, suitable, id) => {
    const result = route(AR_FLOW, ar === 'Yes' ? ['Yes', ar, 'No', suitable] : ['Yes', ar, suitable]);
    expect(result.current.id).toBe(id);
    if (suitable !== 'Yes') expect(result.current).toMatchObject({ stop: true });
  });

  it('keeps unknown AR significance unresolved even when root surgery is indicated', () => {
    expect(route(AR_FLOW, ['Yes', 'Not established']).current).toMatchObject({
      id: 'root-technique-review',
      stop: true,
    });
  });
});
