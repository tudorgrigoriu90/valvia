import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart, TopicNode } from '../../schema/generated/topic';
import { checkFlowchart } from './flowchart';
import { choose, everyPath, walkPath } from './decision-path';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, '../../content/topics/' + slug + '.yaml'), 'utf8')) as TopicNode;

function graph(slug: string): Flowchart {
  const block = topic(slug).blocks?.find((b) => b.id === 'algorithm');
  if (block?.type !== 'algorithm-reference' || !block.flowchart) throw new Error('Missing algorithm');
  expect(checkFlowchart(block.flowchart)).toEqual([]);
  return block.flowchart;
}

function route(flowchart: Flowchart, labels: string[]) {
  let answers: number[] = [];
  for (const label of labels) {
    const path = walkPath(flowchart, answers);
    const current = path.current;
    if (current.kind !== 'decision') throw new Error('No decision available for answer ' + label);
    const slot = current.branches.findIndex((branch) => branch.label === label);
    if (!path.steps.at(-1)?.offered?.includes(slot)) throw new Error('Answer unavailable: ' + label);
    answers = choose(flowchart, answers, current.id, slot);
  }
  return walkPath(flowchart, answers);
}

const MR = 'primary-mr-intervention-thresholds';
const AR = 'aortic-regurgitation-intervention-thresholds';
const SMR = 'secondary-mr-intervention-criteria';
const STABLE = 'Established chronic and stable';
const ACUTE = 'Acute onset or deterioration suspected, or haemodynamic instability';
const UNKNOWN_ACUITY = 'Acuity not established';
const UNCERTAIN_SYMPTOMS = 'Attribution or functional capacity uncertain / unable to test';
const MR_BASE = [STABLE, 'No independent cardiac surgery planned (including catheter-only treatment)'];
const AR_BASE = [
  STABLE,
  'No — assessed, no independent indication',
  'Yes',
  'None of the three operations planned (including catheter-only)',
];
const UNCONFIRMED = 'Unconfirmed or unreliable pressure / competing cause unresolved';
const LOW_PRESSURE = 'Reliable resting SPAP ≤50 mmHg';
const HIGH_PRESSURE = 'Confirmed resting SPAP >50 mmHg';
const PRESSURE_YES = 'Yes — confirmed resting SPAP >50 mmHg';

function note(slug: string, id: string): string {
  const block = topic(slug).blocks?.find((b) => b.id === id);
  if (block?.type !== 'note') throw new Error('Missing note ' + id);
  return block.text;
}

describe('Independent audit V01, V06–07, V11–13, V29–30', () => {
  it.each([MR, AR])('V01: %s never offers elective classification before acute disease is excluded', (slug) => {
    const flowchart = graph(slug);
    expect(route(flowchart, [ACUTE]).current).toMatchObject({ id: 'acute-review', stop: true });
    expect(route(flowchart, [UNKNOWN_ACUITY]).current).toMatchObject({ id: 'acuity-review', stop: true });
    for (const { answers } of everyPath(flowchart)) {
      if (answers[0] !== 0) {
        expect(walkPath(flowchart, answers).steps.every(({ node }) => !node.recommendationClass)).toBe(true);
      }
    }
    const p = route(
      flowchart,
      slug === MR
        ? [...MR_BASE, 'Yes', 'Yes', 'Yes']
        : [...AR_BASE, 'Yes', 'No — Heart Team confirms ineligibility', 'Yes'],
    );
    expect(p.current.recommendationClass).toBe(slug === MR ? 'IIa' : 'IIb');
    const changed = walkPath(flowchart, choose(flowchart, p.answers, 'acuity', 1));
    expect(changed.current.id).toBe('acute-review');
    expect(changed.steps).toHaveLength(3);
  });

  it('V06: a self-limited patient cannot receive watchful waiting; LV and concomitant surgery indications remain independent', () => {
    const mr = graph(MR);
    const ar = graph(AR);
    expect(route(mr, [...MR_BASE, UNCERTAIN_SYMPTOMS, 'No or unknown']).current.id).toBe('functional-review');
    expect(route(mr, [...MR_BASE, UNCERTAIN_SYMPTOMS, 'Yes']).current.recommendationClass).toBe('I');
    expect(route(mr, [STABLE, 'Another valve surgery planned']).current.recommendationClass).toBe('I');
    expect(route(ar, [...AR_BASE, UNCERTAIN_SYMPTOMS, 'No or unknown']).current.id).toBe('functional-review');
    const lv = route(ar, [...AR_BASE, UNCERTAIN_SYMPTOMS, 'Yes']);
    expect(lv.steps.some(({ node }) => node.id === 'surgery-class-i')).toBe(true);
    const asymptomatic = [...AR_BASE, 'No', 'No', 'No'];
    expect(route(ar, [...asymptomatic, 'Test not done / unsafe / infeasible, or findings uncertain']).current.id).toBe(
      'functional-review',
    );
    expect(route(ar, [...asymptomatic, 'No symptoms and preserved exercise capacity documented']).current.id).toBe(
      'follow-up',
    );
    expect(route(ar, [...asymptomatic, 'Symptoms attributable to severe AR during testing']).current.id).toBe(
      'eligible',
    );
  });

  it('V07: 54 mmHg with COPD is not an established isolated pressure marker; 50 is not above 50, validated high pressure and AF remain independent', () => {
    const mr = graph(MR);
    const base = [...MR_BASE, 'No', 'No'];
    const notEstablished = route(mr, [...base, UNCONFIRMED, 'No']);
    if (notEstablished.current.kind !== 'decision') throw new Error('expected decision');
    const pressureSlot = notEstablished.current.branches.findIndex((b) => b.label === PRESSURE_YES);
    expect(notEstablished.steps.at(-1)?.offered).not.toContain(pressureSlot);
    expect(
      route(mr, [...base, UNCONFIRMED, 'No', 'Pressure unconfirmed; qualifying AF not established', 'No']).current.id,
    ).toBe('marker-review');
    expect(
      route(mr, [...base, UNCONFIRMED, 'No', 'Yes — AF attributable to MR confirmed']).current.recommendationClass,
    ).toBe('IIa');
    expect(route(mr, [...base, HIGH_PRESSURE, 'No', PRESSURE_YES]).current.recommendationClass).toBe('IIa');
    expect(
      route(mr, [...base, LOW_PRESSURE, 'No', 'No: AF absent or unrelated to MR, resting SPAP ≤50 mmHg', 'No']).current
        .id,
    ).toBe('watchful-waiting');
    const three = route(mr, [...base, UNCONFIRMED]);
    expect(three.current.detail).toContain('a Yes requires all three non-pressure markers');
  });

  it('V11: separate moderate AR and aorta surveillance, strict thresholds and distinct surgical consideration', () => {
    const text = note(AR, 'aortic-surveillance');
    for (const phrase of [
      'every two years',
      'ECG-triggered CCT or CMR',
      '>45 mm',
      'six months',
      '>3 mm',
      'CTA or CMR',
      'exactly 45 mm',
      '≥45 mm consideration',
    ])
      expect(text).toContain(phrase);
  });

  it('V12: selected staged PCI strategy is IIb C and does not guarantee TEER; CABG and pre-intervention follow-up have distinct paths', () => {
    const smr = graph(SMR);
    const p = route(smr, [
      'No surgery planned; CAD present or isolated pathway criteria not established',
      'Confirmed selected patient and staged PCI plan',
    ]);
    expect(p.current).toMatchObject({ id: 'smr-pci', recommendationClass: 'IIb', levelOfEvidence: 'C' });
    expect(p.current.detail).toContain('Reassess after revascularisation');
    expect(p.current.detail).toContain('at least twice yearly');
    expect(
      route(smr, [
        'No surgery planned; CAD present or isolated pathway criteria not established',
        'No or not established',
      ]).current,
    ).toMatchObject({ id: 'smr-plan-review', stop: true });
    expect(route(smr, ['CABG planned', 'Severe ventricular SMR']).current).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'B',
    });
    const medical = route(smr, [
      'No surgery planned; severe symptomatic SMR without CAD confirmed',
      'Ventricular SMR',
      'No',
    ]);
    expect(medical.current.detail).toContain('at least twice yearly');
  });

  it('V13 and V29–30: peak PISA assumptions and source-specific exercise thresholds remain visible', () => {
    expect(note('ventricular-secondary-mr-severity-grading', 'pisa-timing')).toContain('whole-jet VTI');
    expect(note('key-formulas', 'pisa-limitations')).toContain('21%');
    const stress = note('exercise-echo-in-valvular-disease', 'mr-stress-context');
    for (const phrase of [
      '<18 mm',
      '<19 mm',
      '18 mm meets the table criterion but not the narrative',
      '≥13 mm²',
      '12 mm²',
      'not a modern exercise PH diagnosis',
    ])
      expect(stress).toContain(phrase);
    expect(note('exercise-echo-in-valvular-disease', 'ar-stress-limitations')).toContain(
      'tachycardia shortens diastole',
    );
  });

  it('revised previously reviewed content has renewed SME approval', () => {
    for (const slug of [
      MR,
      AR,
      SMR,
      'tavi-for-aortic-regurgitation',
      'ventricular-secondary-mr-severity-grading',
      'key-formulas',
      'exercise-echo-in-mr',
      'exercise-echo-in-valvular-disease',
    ]) {
      expect(topic(slug).status).toBe('published');
      expect(topic(slug).lastReviewed).toBe('2026-12-23');
    }
  });
});
