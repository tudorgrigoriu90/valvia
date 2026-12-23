import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode, Flowchart } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;

function graph(slug: string, id: string): Flowchart {
  const block = topic(slug).blocks?.find((b) => b.id === id);
  if (block?.type !== 'algorithm-reference' || !block.flowchart) throw new Error('Missing algorithm');
  return block.flowchart;
}

function route(flowchart: Flowchart, labels: readonly string[]) {
  let answers: number[] = [];
  for (const label of labels) {
    const current = walkPath(flowchart, answers).current;
    if (current.kind !== 'decision') throw new Error(`No decision for ${label}`);
    const slot = current.branches.findIndex((branch) => branch.label === label);
    if (slot < 0) throw new Error(`Missing option ${label} for ${current.id}`);
    answers = choose(flowchart, answers, current.id, slot);
  }
  return walkPath(flowchart, answers);
}

const ph = graph('echo-probability-of-ph', 'algorithm');
const tamponade = graph('cardiac-tamponade', 'esc-management');
const warningAbsent = 'No, assessed and absent';
const causeAbsent = 'No, assessed and not suspected';

describe('B02 – PH probability never establishes urgency alone', () => {
  it('keeps Figure 5 intermediate probability in the synthetic stable 3.1 m/s example', () => {
    const stable = route(ph, ['2.9–3.4', 'No', warningAbsent, 'No']);
    expect(stable.current.id).toBe('echo-follow-up');
    expect(stable.steps.some((step) => step.node.id === 'intermediate')).toBe(true);
    expect(stable.current).toMatchObject({ recommendationClass: 'IIa' });
    expect(stable.current.detail).toContain('PH centre assessment with intermediate/high probability');
  });
  it.each([
    ['2.9–3.4', 'No'],
    ['≤2.8 or not measurable', 'No'],
    ['≤2.8 or not measurable', 'Not established'],
    ['>3.4'],
  ])('warning signs override %j without erasing probability', (...path) => {
    const urgent = route(ph, [...path, 'Yes, any warning sign']);
    expect(urgent.current).toMatchObject({ id: 'urgent-assessment', stop: true });
    expect(urgent.current.detail).toContain('RHC is not automatically indicated');
    expect(
      urgent.steps.some((step) =>
        ['low', 'intermediate', 'high', 'probability-not-established'].includes(step.node.id),
      ),
    ).toBe(true);
  });
  it('unknown warning signs, unknown risk and incomplete echo data do not allow routine disposition', () => {
    expect(route(ph, ['2.9–3.4', 'No', 'Not established']).current.id).toBe('urgency-unresolved-stop');
    expect(
      route(ph, ['2.9–3.4', 'No', 'No acute warning signs, but RV dysfunction or elevated cardiac biomarkers']).current
        .id,
    ).toBe('immediate-ph-centre');
    expect(route(ph, ['2.9–3.4', 'No', warningAbsent, 'Not established']).current.id).toBe('risk-unresolved');
    expect(route(ph, ['≤2.8 or not measurable', 'Not established', warningAbsent]).current.id).toBe(
      'probability-unresolved-stop',
    );
    expect(route(ph, ['≤2.8 or not measurable', 'No', warningAbsent, 'Yes', 'Yes']).current.id).toBe(
      'cteph-assessment',
    );
  });
  it('all routine outcomes require explicitly absent warning signs and stale dispositions disappear', () => {
    expect(checkFlowchart(ph)).toEqual([]);
    for (const path of everyPath(ph).filter((entry) =>
      ['echo-follow-up', 'alternative-diagnosis', 'further-assessment'].includes(entry.end),
    )) {
      const completed = walkPath(ph, path.answers);
      expect(
        completed.steps.some(
          (step) =>
            step.node.id.startsWith('urgency-') &&
            step.node.kind === 'decision' &&
            step.node.branches[step.choice ?? -1]?.label === warningAbsent,
        ),
      ).toBe(true);
    }
    const stable = route(ph, ['2.9–3.4', 'No', warningAbsent, 'No']);
    const revised = walkPath(ph, choose(ph, stable.answers, 'urgency-intermediate', 0));
    expect(revised.current.id).toBe('urgent-assessment');
    expect(revised.steps.some((step) => step.node.id === 'echo-follow-up')).toBe(false);
  });
  it('cites warning signs and V/Q work-up and has recorded clinical review', () => {
    const p = topic('echo-probability-of-ph');
    expect(p.status).toBe('published');
    const vq = p.blocks?.find((block) => block.id === 'cteph-workup');
    expect(vq).toMatchObject({
      type: 'note',
      citation: { source: 'esc-ers-2022-pulmonary-hypertension', locator: { section: '5.1.6' } },
    });
    expect(vq?.type === 'note' && vq.text).toContain('V/Q');
  });
});

describe('B03 – tamponade deferral requires stable and cause-directed assessment', () => {
  it.each([
    [['No, or not known'], 'unstable'],
    [['Yes, stable', 'Yes, suspected'], 'purulent-drainage'],
    [['Yes, stable', causeAbsent, 'Yes, suspected'], 'bleeding-assessment'],
    [['Yes, stable', 'Not established'], 'cause-unresolved'],
    [['Yes, stable', causeAbsent, 'Not established'], 'cause-unresolved'],
    [
      ['Yes, stable', causeAbsent, causeAbsent, 'Exactly 6 points, or more than 6 points from one category only'],
      'boundary',
    ],
    [['Yes, stable', causeAbsent, causeAbsent, 'Score not established'], 'no-score'],
    [['Yes, stable', causeAbsent, causeAbsent, 'Less than 6 points', 'Not established'], 'inflammation-unresolved'],
  ] as const)('no deferral with %j', (labels, id) => {
    expect(route(tamponade, labels).current).toMatchObject({ id, stop: true });
  });
  it('separates established inflammation from absent inflammation before possible delay, and clears stale results', () => {
    expect(checkFlowchart(tamponade)).toEqual([]);
    const base = ['Yes, stable', causeAbsent, causeAbsent, 'Less than 6 points'];
    const inflamed = route(tamponade, [...base, 'Yes, established']);
    const noInflammation = route(tamponade, [...base, warningAbsent]);
    expect(inflamed.current.id).toBe('postpone');
    expect(inflamed.current.detail).toContain('established inflammation');
    expect(noInflammation.current.id).toBe('postpone-non-inflammatory');
    expect(noInflammation.current.detail).toContain('anti-inflammatory therapy is not recommended');
    const revised = walkPath(tamponade, choose(tamponade, inflamed.answers, 'purulent-cause', 0));
    expect(revised.current.id).toBe('purulent-drainage');
    expect(revised.steps.some((step) => step.node.id === 'postpone')).toBe(false);
    const allDeferred = everyPath(tamponade).filter((path) => path.end.startsWith('postpone'));
    expect(allDeferred).toHaveLength(2);
    for (const path of allDeferred) expect(path.answers.slice(0, 4)).toEqual([0, 1, 1, 2]);
  });
});

describe('B11 – regional low-pressure tamponade caveats', () => {
  it.each(['cardiac-tamponade', 'pericardial-effusion'])(
    'records limitations and urgent additional imaging on %s',
    (slug) => {
      const p = topic(slug);
      expect(p.status).toBe('published');
      const note = p.blocks?.find((block) => ['atypical-signs', 'regional-compression'].includes(block.id));
      if (note?.type !== 'note') throw new Error('Missing atypical tamponade safety note');
      expect(note.text).toContain('low-pressure tamponade');
      expect(note.text).toContain('TEE');
      expect(note.text).toContain('urgent clinical reassessment');
      expect(note.citation?.locator.page).toBe('986–987');
    },
  );
});
