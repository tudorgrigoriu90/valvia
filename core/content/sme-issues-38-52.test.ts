import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';
import { checkFlowchart } from './flowchart';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;
const block = (slug: string, id: string) => topic(slug).blocks?.find((b) => b.id === id);

describe('SME issues #38–52', () => {
  it('retains the review ribbon on topics with new or altered clinical content', () => {
    for (const slug of [
      'aortic-stenosis-severity-grading',
      'classical-low-flow-low-gradient-as',
      'paradoxical-low-flow-low-gradient-as',
      'aortic-regurgitation-severity-grading',
      'aortic-regurgitation-intervention-thresholds',
      'primary-mr-intervention-thresholds',
      'secondary-mr-intervention-criteria',
    ]) {
      expect(topic(slug).status).toBe('draft');
    }
  });
  it('marks only explicitly reviewed topics without intervening clinical changes as published', () => {
    for (const slug of [
      'asymptomatic-severe-as',
      'tavi-imaging',
      'primary-mr-severity-grading',
      'atrial-secondary-mr',
    ]) {
      expect(topic(slug)).toMatchObject({ status: 'published', lastReviewed: '2026-12-23' });
    }
    for (const slug of ['tavi-for-aortic-regurgitation', 'ventricular-secondary-mr-severity-grading']) {
      expect(topic(slug).status).toBe('draft');
      expect(topic(slug).lastReviewed).toBeUndefined();
    }
  });
  it('preserves endpoint context on the discordant AS page', () => {
    const endpoint = block('aortic-stenosis-discordant-grading', 'severe-as-endpoint-context');
    expect(endpoint?.type).toBe('note');
    if (endpoint?.type !== 'note') throw new Error('test fixture missing');
    expect(endpoint.text).toContain('Recommendation Table 12');
  });
  it('contains all four Figure 9 decision domains and leaves lifetime management neutral', () => {
    for (const id of ['factors-figure', 'factors-anatomic', 'factors-concomitant', 'factors-lifetime'])
      expect(block('tavi-imaging', id)?.type).toBe('criteria-checklist');
    const lifetime = block('tavi-imaging', 'factors-lifetime');
    if (lifetime?.type !== 'criteria-checklist') throw new Error('test fixture missing');
    expect(lifetime.criteria.some((criterion) => criterion.text.includes('not assign lifetime management'))).toBe(true);
  });
  it('keeps strict and inclusive thresholds separate in the ESC Figure 4 overview', () => {
    const quantitative = block('aortic-regurgitation-severity-grading', 'esc-severe-ar-quantitative');
    expect(quantitative?.type).toBe('threshold-list');
    if (quantitative?.type !== 'threshold-list') throw new Error('test fixture missing');
    expect(quantitative.values.filter((value) => value.parameter === 'regurgitant-fraction')).toMatchObject([
      { operator: '>', value: 50, modality: 'Echo' },
      { operator: '>', value: 40, modality: 'CMR' },
    ]);
    const overview = block('aortic-regurgitation-severity-grading', 'esc-ar-imaging-overview');
    if (overview?.type !== 'algorithm-reference' || overview.flowchart === undefined)
      throw new Error('test fixture missing');
    expect(checkFlowchart(overview.flowchart)).toEqual([]);
    expect(overview.flowchart.nodes.some((node) => node.kind === 'decision')).toBe(false);
  });
  it('presents the normalised EROA without removing original units and indication', () => {
    const esc = block('ventricular-secondary-mr-severity-grading', 'esc-severe-smr');
    if (esc?.type !== 'threshold-list') throw new Error('test fixture missing');
    expect(esc.values[0]).toMatchObject({
      value: 0.3,
      unit: 'cm²',
    });
    expect(esc.values[0].caveats?.join(' ')).toContain('Original: 30 mm²');
    expect(topic('ventricular-secondary-mr-severity-grading').comparisonPresentation?.mode).toBe('contextual');
  });
  it('lists all 11 EHJ Table 7 predictors in one unweighted section and leaves the formal gate intact', () => {
    const table = block('secondary-mr-intervention-criteria', 'teer-outcome-criteria');
    if (table?.type !== 'criteria-checklist') throw new Error('test fixture missing');
    expect(table.criteria).toHaveLength(11);
    expect(table.criteria.every((criterion) => criterion.category === undefined)).toBe(true);
    const gate = block('secondary-mr-intervention-criteria', 'algorithm');
    if (gate?.type !== 'algorithm-reference' || gate.flowchart === undefined) throw new Error('test fixture missing');
    expect(gate.flowchart.nodes.find((node) => node.id === 'formal-class-i')?.text).toContain('LVEF <50%');
  });
});
