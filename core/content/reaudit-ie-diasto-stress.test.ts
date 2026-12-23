import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './loader';
import { choose, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const topic = (id: string) => {
  const found = bundle.topics.get(id);
  if (found === undefined) throw new Error('Missing topic: ' + id);
  return found;
};
const block = (topicId: string, id: string) => {
  const found = topic(topicId).blocks?.find((item) => item.id === id);
  if (found === undefined) throw new Error('Missing block: ' + id);
  return found;
};
const graph = (topicId: string, id: string) => {
  const found = block(topicId, id);
  if (found.type !== 'algorithm-reference' || found.flowchart === undefined)
    throw new Error('Missing algorithm: ' + id);
  return found.flowchart;
};

describe('Clinical re-audit B07–B09', () => {
  it('distinguishes isolated cerebral microbleeds from qualifying vascular dissemination', () => {
    const minor = block('endocarditis-diagnostic-criteria', 'minor-criteria');
    const classification = block('endocarditis-diagnostic-criteria', 'ie-classification');
    if (minor.type !== 'criteria-checklist' || classification.type !== 'criteria-checklist')
      throw new Error('Missing criteria');
    expect(minor.criteria).toHaveLength(5);
    expect(minor.criteria.find((criterion) => criterion.text.includes('Vascular dissemination'))?.text).toContain(
      'isolated cerebral microbleeds detected on MRI do not count as a minor criterion',
    );
    expect(
      minor.criteria.find((criterion) => criterion.text.includes('Vascular dissemination'))?.citation.locator.section,
    ).toBe('5.4.3');
    expect(classification.criteria.find((criterion) => criterion.text.startsWith('Possible IE'))?.text).toContain(
      'one major and two qualifying minor criteria plus isolated cerebral microbleeds remain possible IE',
    );
  });
  it('distinguishes microbleeds from overt haemorrhage without changing the independent cardiac indication', () => {
    const chart = graph('endocarditis-surgical-thresholds', 'timing');
    const options = chart.parallelStart?.qualifier?.options;
    const microbleeds = options?.find((entry) => entry.label === 'Isolated cerebral microbleeds (MRI)');
    const overt = options?.find((entry) => entry.label === 'Intracranial haemorrhage');
    expect(microbleeds?.detail).toContain(
      'By themselves they should not postpone surgery when independently indicated',
    );
    expect(microbleeds?.detail).toContain('neuroradiological clarification');
    expect(microbleeds?.detail).not.toContain('delay beyond one month');
    expect(overt?.detail).toContain('not isolated cerebral microbleeds');
    expect(overt?.detail).toContain('No fixed deadline');
    expect(walkPath({ ...chart, start: 'shock' }, [0]).current.id).toBe('emergency-surgery');
    expect(checkFlowchart(chart)).toEqual([]);
  });
  it('keeps strict TRV in the narrative, exposes the inclusive key point and records the three synthetic boundary cases', () => {
    const positive = block('diastolic-stress-echocardiography', 'abnormal-test');
    const caveat = block('diastolic-stress-echocardiography', 'acquisition-and-boundary');
    if (positive.type !== 'threshold-list' || caveat.type !== 'note')
      throw new Error('Missing diastolic stress content');
    expect(positive.values.find((value) => value.parameter === 'tr-velocity')).toMatchObject({
      operator: '>',
      value: 3.2,
    });
    expect(positive.values.find((value) => value.parameter === 'tr-velocity')?.caveats?.join(' ')).toContain(
      '≥3.2 m/s',
    );
    expect(caveat.text).toContain('3.19 m/s does not satisfy the definite-positive pair');
    expect(caveat.text).toContain('3.20 m/s is a source-boundary result');
    expect(caveat.text).toContain('3.21 m/s satisfies both source versions');
    expect(caveat.text).toContain('1–2 minutes');
    expect(caveat.text).toContain(
      'Unresolved fused waves or an unusable TR envelope preclude a confident negative classification',
    );
    expect(caveat.citation?.locator.page).toBe('556');
  });
  it('requires confirmed pairs and routes source-boundary or incomplete exercise echo to further assessment', () => {
    const chart = graph('hfpef-diagnosis', 'hfpef-algorithm');
    expect(checkFlowchart(chart)).toEqual([]);
    const prior = [0, 0, 0, 0, 0, 1];
    const atExercise = walkPath(chart, prior).current;
    expect(atExercise.id).toBe('exercise');
    if (!('branches' in atExercise)) throw new Error('Missing exercise decision branches');
    expect(atExercise.detail).toContain('Fused waves, unreliable or unavailable TR velocity');
    expect(atExercise.branches[0].label).toContain('(average E/e′ ≥14 or septal E/e′ ≥15) and TRV >3.2 m/s');
    expect(atExercise.branches[1].label).toContain('E/e′ <10 and TRV <2.8 m/s');
    expect(walkPath(chart, [...prior, 0]).current.id).toBe('hfpef'); // reliable >3.20 plus qualifying E/e′
    expect(walkPath(chart, [...prior, 1]).current.id).toBe('non-cardiac'); // reliable, adequate normal pair
    expect(walkPath(chart, [...prior, 2]).current.id).toBe('rhc'); // exactly 3.20 not definitive
    expect(walkPath(chart, [...prior, 3]).current.id).toBe('rhc'); // 3.19 with raised E/e′ or unusable/discordant data
    const revised = choose(chart, [...prior, 0], 'exercise', 2);
    expect(walkPath(chart, revised).steps.some((step) => step.node.id === 'hfpef')).toBe(false);
    expect(walkPath(chart, [...revised, 4]).current.id).toBe('no-result');
    expect(walkPath(chart, [...prior, 1]).current.detail).toContain('invasive assessment with exercise');
  });
  it('explains why equal workload but delayed treadmill clips are not equivalent, without a new binary threshold', () => {
    const acquisition = block('ischaemia-and-viability-criteria', 'treadmill-acquisition');
    const adequate = block('ischaemia-and-viability-criteria', 'adequacy');
    if (acquisition.type !== 'note' || adequate.type !== 'threshold-list') throw new Error('Missing stress content');
    expect(adequate.values.find((value) => value.parameter === 'predicted-workload')?.caveats?.join(' ')).toContain(
      'Workload alone does not establish diagnostic-quality images',
    );
    for (const phrase of [
      '1–2 minutes',
      '60 seconds',
      'four minutes',
      'reduced sensitivity',
      'not a new binary invalidity threshold',
      'different acquisition protocol',
    ])
      expect(acquisition.text).toContain(phrase);
    expect(acquisition.citation?.locator.page).toBe('8');
  });
  it('retains draft clinical status on the five touched topics', () => {
    for (const id of [
      'endocarditis-diagnostic-criteria',
      'endocarditis-surgical-thresholds',
      'diastolic-stress-echocardiography',
      'hfpef-diagnosis',
      'ischaemia-and-viability-criteria',
    ])
      expect(topic(id).status).toBe('draft');
  });
});
