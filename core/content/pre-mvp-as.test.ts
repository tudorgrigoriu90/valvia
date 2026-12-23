import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;
const AS = [
  'aortic-stenosis-discordant-grading',
  'aortic-stenosis-severity-grading',
  'classical-low-flow-low-gradient-as',
  'paradoxical-low-flow-low-gradient-as',
] as const;
const figure = (slug: string) => {
  const block = topic(slug).blocks?.find((b) => b.id === 'algorithm' || b.id === 'esc-integrative-algorithm');
  if (block?.type !== 'algorithm-reference' || !block.flowchart) throw new Error('Missing Figure 6');
  return block.flowchart;
};

describe('Pre-MVP audit A01: ESC/EACTS Figure 6 plus section 8.2.1', () => {
  const chart = figure(AS[0]);
  it('updates all copies identically and restores draft pending adjudication', () => {
    for (const slug of AS) {
      expect(figure(slug)).toEqual(chart);
      expect(checkFlowchart(figure(slug))).toEqual([]);
      expect(topic(slug).status).toBe('draft');
      expect(topic(slug).lastReviewed).toBeUndefined();
    }
  });
  it('does not send Vmax 3.9, mean PG 42, AVA 1.15 to the low-gradient arm', () => {
    expect(walkPath(chart, [2, 0]).current.id).toBe('errors-high-gradient');
    expect(walkPath(chart, [2, 0, 0, 0]).current.id).toBe('reassess');
    expect(walkPath(chart, [2, 0, 0, 1]).current.id).toBe('severe-discordant');
    expect(walkPath(chart, [2, 0, 0, 2]).current.id).toBe('measurement-unresolved');
    expect(walkPath(chart, [2, 0, 1]).current.id).toBe('measurement-unresolved');
    expect(walkPath(chart, [2, 0, 2]).current.id).toBe('measurement-unresolved');
    expect(walkPath(chart, [2, 1]).current.id).toBe('velocity-gradient-discordance');
    expect(walkPath(chart, [2, 2]).current.id).toBe('measurement-unresolved');
  });
  it('requires integrated review for a reverse mismatch (Vmax 4.1, mean PG 33)', () => {
    expect(walkPath(chart, [3]).current.id).toBe('velocity-gradient-discordance');
    expect(walkPath(chart, [4]).current.id).toBe('measurement-unresolved');
    expect(everyPath(chart).filter((path) => path.end === 'non-severe')).toEqual([
      { answers: [1, 1], end: 'non-severe' },
    ]);
  });
  it('preserves both concordant controls and the low-flow confirmation route', () => {
    expect(walkPath(chart, [0, 0]).current.id).toBe('severe');
    expect(walkPath(chart, [1, 1]).current.id).toBe('non-severe');
    expect(walkPath(chart, [0, 1, 0, 1]).current.id).toBe('severe-discordant');
    expect(walkPath(chart, [1, 0, 0, 0, 1, 0, 0]).current.id).toBe('severe-supported');
  });
  it('clears the previous interpretation after changing the opening answer', () => {
    const changed = choose(chart, [2, 0, 0, 1], 'high-gradient', 3);
    expect(changed).toEqual([3]);
    expect(walkPath(chart, changed).current.id).toBe('velocity-gradient-discordance');
  });
});

describe('Pre-MVP audit A10: symptomatic severe AS exercise contraindication', () => {
  it('keeps the warning at the stress row and in the intervention symptom question', () => {
    const stress = topic('exercise-echo-in-valvular-disease').blocks?.find((b) => b.id === 'valvular-cut-offs');
    if (stress?.type !== 'threshold-list') throw new Error('Missing stress measurement table');
    const row = stress.values.find((value) => value.parameter === 'aortic-mean-gradient-increase');
    expect(row?.interpretation).toMatch(
      /Exercise testing is contraindicated in severe AS with definite or probable cardiac symptoms/i,
    );
    expect(row?.interpretation).toContain('apparently asymptomatic');
    expect(row?.citation.locator.page).toContain('119');
    const intervention = topic('asymptomatic-severe-as').blocks?.find((b) => b.id === 'algorithm');
    if (intervention?.type !== 'algorithm-reference' || !intervention.flowchart) throw new Error('Missing Figure 7');
    const symptom = intervention.flowchart.nodes.find((node) => node.id === 'symptoms');
    expect(symptom?.detail).toMatch(/contraindicated in severe AS with definite or probable cardiac symptoms/i);
    expect(symptom?.detail).toContain('supervised');
    expect(symptom?.detail).toContain('dobutamine');
  });
});
