import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart, TopicNode } from '../../schema/generated/topic';
import { checkFlowchart } from './flowchart';
import { choose, everyPath, walkPath } from './decision-path';

function figure(id: string): Flowchart {
  const topic = parse(
    readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8'),
  ) as TopicNode;
  if (id === 'asymptomatic-severe-as') {
    expect(topic.status).toBe('published');
    expect(topic.lastReviewed).toBe('2026-12-23');
  } else {
    expect(topic.status).toBe('published');
    expect(topic.lastReviewed).toBe('2026-12-23');
  }
  const block = topic.blocks?.find((b) => b.id === 'algorithm');
  if (block?.type !== 'algorithm-reference' || !block.flowchart) throw new Error('Missing algorithm');
  expect(checkFlowchart(block.flowchart)).toEqual([]);
  return block.flowchart;
}

function route(flowchart: Flowchart, labels: string[]) {
  let answers: number[] = flowchart === MR || flowchart === AR ? [0] : [];
  for (const label of labels) {
    const current = walkPath(flowchart, answers).current;
    if (current.kind !== 'decision') throw new Error('Not a decision: ' + current.id);
    const index = current.branches.findIndex((branch) => branch.label === label);
    if (index < 0) throw new Error('Missing label: ' + label + ' at ' + current.id);
    answers = choose(flowchart, answers, current.id, index);
  }
  return walkPath(flowchart, answers);
}

const AR = figure('aortic-regurgitation-intervention-thresholds');
const AS = figure('asymptomatic-severe-as');
const MR = figure('primary-mr-intervention-thresholds');
const SMR = figure('secondary-mr-intervention-criteria');
const TR = figure('tr-intervention-thresholds');
const NONE_AR = 'None of the three operations planned (including catheter-only)';
const NONE_AS = 'No surgery planned (including catheter-only); severe AS confirmed';
const NONE_MR = 'No independent cardiac surgery planned (including catheter-only treatment)';
const UNKNOWN = 'No qualifying operation confirmed; plans uncertain';
const NOROOT = 'No — assessed, no independent indication';

describe('C02 - independent concomitant surgical indications', () => {
  it.each([
    ['Another valve surgery planned', 'concomitant-valve'],
    ['CABG and another valve surgery planned', 'concomitant-cabg-valve'],
    ['Ascending aortic and another valve surgery planned', 'concomitant-ascending-valve'],
    ['CABG, ascending aortic and another valve surgery planned', 'concomitant-all'],
  ])('retains severe AR indication with %s', (plan, id) => {
    const p = route(AR, [NOROOT, 'Yes', plan, 'No — assessed']);
    expect(p.steps.find((s) => s.node.id === id)?.node).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(p.current.id).toBe('concomitant-review');
    const symptoms = route(AR, [NOROOT, 'Yes', plan, 'Yes — symptoms or qualifying LV measurement']);
    expect(symptoms.steps.some((s) => s.node.id === 'concomitant-independent')).toBe(true);
  });
  it('AR controls handle no plan or catheter-only, unknown plan, and moderate AR', () => {
    expect(
      route(AR, [NOROOT, 'Yes', NONE_AR, 'No', 'No', 'No', 'No symptoms and preserved exercise capacity documented'])
        .current.id,
    ).toBe('follow-up');
    expect(route(AR, [NOROOT, 'Yes', UNKNOWN, 'No — assessed']).current.id).toBe('concomitant-review');
    expect(route(AR, [NOROOT, 'No', 'Yes']).current).toMatchObject({ id: 'nonsevere-concomitant-review', stop: true });
    const root = route(AR, ['Yes', 'Yes', 'Yes', 'Another valve surgery planned', 'Yes']);
    expect(root.steps.find((s) => s.node.id === 'root-valve')?.node).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
  });
  it.each([
    'CABG planned',
    'Ascending aortic surgery planned',
    'Another valve surgery planned',
    'CABG and ascending aortic surgery planned',
    'CABG and another valve surgery planned',
    'Ascending aortic and another valve surgery planned',
    'CABG, ascending aortic and another valve surgery planned',
  ])('severe and moderate AS have different classes with %s', (plan) => {
    expect(route(AS, [plan, 'Confirmed severe AS']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(route(AS, [plan, 'Confirmed moderate AS in normal flow']).current).toMatchObject({
      recommendationClass: 'IIa',
      levelOfEvidence: 'C',
    });
    expect(route(AS, [plan, 'Mild or unresolved severity']).current).toMatchObject({ stop: true });
  });
  it('AS without a surgical plan may reach isolated surveillance, but known or unknown operations never do', () => {
    const p = route(AS, [
      NONE_AS,
      'No',
      'No',
      'No — no qualifying fall (including exactly 20 mmHg)',
      'Yes',
      'Severe high-gradient AS',
      'No',
      'No qualifying BP fall and surveillance appropriate',
    ]);
    expect(p.current.id).toBe('surveillance');
    expect(route(AS, [UNKNOWN]).current).toMatchObject({ stop: true });
    expect(route(AS, ['No surgery planned; moderate AS confirmed']).current).toMatchObject({
      id: 'as-moderate-no-surgery',
      stop: true,
    });
    expect(
      everyPath(AS)
        .filter(({ end }) => end === 'surveillance')
        .every(({ answers }) => answers[0] === 0),
    ).toBe(true);
  });
  it('primary MR with planned other valve surgery cannot yield watchful waiting', () => {
    expect(route(MR, ['Another valve surgery planned']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(route(MR, ['CABG and another valve surgery planned']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(route(MR, [UNKNOWN]).current).toMatchObject({ stop: true });
    expect(route(MR, ['MR non-severe or severity / mechanism not confirmed']).current).toMatchObject({ stop: true });
    expect(route(MR, ['CABG planned']).current).toMatchObject({ stop: true });
    expect(
      route(MR, [
        NONE_MR,
        'No',
        'No',
        'Reliable resting SPAP ≤50 mmHg',
        'No',
        'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg',
        'No',
      ]).current.id,
    ).toBe('watchful-waiting');
  });
  it('separate ventricular SMR CABG and other-valve surgery recommendations', () => {
    expect(route(SMR, ['CABG planned', 'Severe ventricular SMR']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'B',
    });
    expect(route(SMR, ['CABG planned', 'Moderate ventricular SMR']).current).toMatchObject({
      recommendationClass: 'IIb',
      levelOfEvidence: 'B',
    });
    expect(route(SMR, ['Another valve surgery planned', 'Yes']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(route(SMR, ['Another valve surgery planned', 'No or uncertain']).current).toMatchObject({ stop: true });
    expect(route(SMR, ['CABG and another valve surgery planned', 'Severe ventricular SMR']).current.detail).toContain(
      'I B',
    );
  });
});

describe('C05 - isolated TR', () => {
  it('moderate TR only supports a concomitant repair recommendation with left-sided surgery', () => {
    expect(route(TR, ['No', 'Mild or moderate TR']).current).toMatchObject({ stop: true, id: 'isolated-review' });
    expect(route(TR, ['Yes', 'Moderate primary or secondary TR']).current).toMatchObject({
      id: 'concomitant-moderate',
      recommendationClass: 'IIa',
      levelOfEvidence: 'B',
    });
    expect(route(TR, ['No', 'Severity or mechanism uncertain']).current).toMatchObject({ stop: true });
  });
  it.each(['Severe primary TR', 'Severe secondary TR'])(
    'separate %s eligibility checks and retained asymptomatic transcatheter restriction',
    (severity) => {
      expect(route(TR, ['No', severity, 'No', 'Yes', 'Yes']).current.id).toBe('tv-surgery');
      expect(route(TR, ['No', severity, 'Unknown']).current).toMatchObject({ stop: true });
      expect(route(TR, ['No', severity, 'No', 'Attribution uncertain']).current).toMatchObject({ stop: true });
      const p = route(TR, ['No', severity, 'No', 'No', 'Yes', 'No']);
      expect(p.steps.at(-1)?.offered).toEqual([1]);
      expect(
        route(TR, ['No', severity, 'No', 'No', 'Yes', 'No', 'Not all conditions met or uncertain']).current.id,
      ).toBe('heart-team-review');
    },
  );
});
