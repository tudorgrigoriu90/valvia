import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const topic = (slug: string) =>
  parse(readFileSync(join(import.meta.dirname, '../../content/topics', `${slug}.yaml`), 'utf8')) as TopicNode;
const ms = topic('mitral-stenosis-intervention-thresholds');
const chart = ms.blocks?.find((b) => b.id === 'algorithm');
if (chart?.type !== 'algorithm-reference' || chart.flowchart === undefined)
  throw new Error('Missing rheumatic MS figure');
const flow = chart.flowchart;
const assess = (answers: string[]) => {
  let selected: number[] = [];
  for (const answer of answers) {
    const current = walkPath(flow, selected).current;
    if (current.kind !== 'decision') throw new Error('Not a decision: ' + current.id);
    const index = current.branches.findIndex((branch) => branch.label === answer);
    if (index < 0) throw new Error('Unrecognised answer: ' + answer);
    selected = choose(flow, selected, current.id, index);
  }
  return walkPath(flow, selected);
};
const paroxysmal = 'Yes — paroxysmal AF, including established recurrent AF';
const suitable = 'No — confirmed suitable and contraindications excluded';
const noRisk = 'No — AF absent and no other qualifying risk factor';

describe('B06: preserve asymptomatic rheumatic MS risk and PMC suitability', () => {
  it('distinguishes Table 8 from Figure 14 and records clinical review', () => {
    expect(ms.status).toBe('published');
    expect(ms.lastReviewed).toBe('2026-12-23');
    expect(checkFlowchart(flow)).toEqual([]);
    expect(flow.notes?.join(' ')).toContain('Recommendation Table 8 (p. 4682)');
  });

  it.each(['Yes — new-onset AF', paroxysmal, 'Yes — other qualifying risk factor, without permanent AF'])(
    'confirmed qualifying marker and absence of contraindications: %s',
    (marker) => {
      const result = assess(['No', marker, suitable]).current;
      expect(result).toMatchObject({
        id: 'pmc-consider',
        recommendationClass: 'IIa',
        levelOfEvidence: 'C',
      });
      expect(result.detail).toContain('no unfavourable clinical/anatomical characteristics or PMC contraindications');
    },
  );

  it('does not silently equate no AF with unexplained symptoms, or permanent AF with paroxysmal AF', () => {
    expect(assess(['No', noRisk, 'No']).current.id).toBe('follow-up');
    expect(assess(['No', noRisk, 'Not assessed or inconclusive']).current).toMatchObject({
      id: 'assessment-unresolved',
      stop: true,
    });
    for (const label of [
      'Permanent AF only, without another qualifying risk factor',
      'Permanent AF with another qualifying risk factor',
    ]) {
      const result = assess(['No', label]).current;
      expect(result).toMatchObject({ id: 'af-assessment', stop: true });
      expect(result.detail).toContain('Permanent AF is unfavourable for PMC');
      expect(result.recommendationClass).toBeUndefined();
    }
  });

  it('contraindication or unknown suitability, including LA thrombus, blocks the asymptomatic PMC route', () => {
    const gate = assess(['No', paroxysmal]).current;
    expect(gate.detail).toContain('TOE exclusion of LA thrombus');
    expect(gate.detail).toContain('More than mild MR');
    const unresolved = assess(['No', paroxysmal, 'Unknown or incompletely assessed']).current;
    expect(unresolved).toMatchObject({ id: 'assessment-unresolved', stop: true });
    const surgery = assess(['No', paroxysmal, 'Yes', 'Yes']).current;
    expect(surgery.id).toBe('surgery-low-risk');
    expect(assess(['No', paroxysmal, 'Yes', 'No or unknown']).current).toMatchObject({
      id: 'assessment-unresolved',
      stop: true,
    });
  });

  it('does not mislabel a positive exercise test as the asymptomatic high-risk Class IIa C indication', () => {
    const result = assess(['No', noRisk, 'Yes', suitable]).current;
    expect(result.id).toBe('pmc');
    expect(result.recommendationClass).toBeUndefined();
  });

  it('every PMC IIa C route is gated and changing historical rhythm clears stale advice', () => {
    for (const path of everyPath(flow).filter((p) => p.end === 'pmc-consider')) {
      const walked = walkPath(flow, path.answers);
      expect(walked.steps.some((step) => step.node.id === 'pmc-unsuitable')).toBe(true);
      expect(walked.steps.some((step) => step.node.id === 'high-risk')).toBe(true);
    }
    const original = assess(['No', paroxysmal, suitable]);
    const risk = original.steps.find((step) => step.node.id === 'high-risk')?.node;
    if (risk?.kind !== 'decision') throw new Error('Missing risk question');
    const now = choose(
      flow,
      original.answers,
      'high-risk',
      risk.branches.findIndex((b) => b.label === noRisk),
    );
    const updated = walkPath(flow, now);
    expect(updated.current.id).toBe('exercise-symptoms');
    expect(updated.steps.some((step) => step.node.id === 'pmc-consider')).toBe(false);
  });
});

describe('B15/B16: mixed valve disease and ASD anatomy boundaries', () => {
  it('preserves both official MVA operators and never infers replacement from isolated area', () => {
    for (const [slug, id] of [
      ['multiple-and-mixed-valve-disease', 'mixed-ms-mr'],
      ['rheumatic-ms-severity-grading', 'mixed-mitral-context'],
    ] as const) {
      const t = topic(slug);
      const b = t.blocks?.find((entry) => entry.id === id);
      if (b?.type !== 'note') throw new Error('Missing mixed disease note');
      expect(b.text).toContain('≤1.5 cm²');
      expect(b.text).toContain('<1.5 cm²');
      expect(b.text).toContain('>1.5 cm²');
      expect(b.text).toContain('moderate MR');
      expect(b.text).toContain('more than mild MR');
      expect(b.citation?.locator.section).toContain('13.3.3');
      expect(t.status).toBe('published');
    }
    const mixed = topic('multiple-and-mixed-valve-disease').blocks?.find((b) => b.id === 'mixed-ms-mr');
    if (mixed?.type !== 'note') throw new Error('Missing mixed disease note');
    expect(mixed.text).toContain('MVA 1.7 cm²');
    expect(mixed.text).toContain('not an automatic decision');
  });

  it('both ASD and screening pages distinguish incomplete anatomy before routine rim evaluation', () => {
    for (const [slug, note, values] of [
      ['atrial-septal-defect', 'anatomy-before-rims', 'rims'],
      ['tee-screening-before-structural-interventions', 'sinus-venosus-screening', 'screening-criteria'],
    ] as const) {
      const t = topic(slug);
      const anatomy = t.blocks?.find((b) => b.id === note);
      const thresholds = t.blocks?.find((b) => b.id === values);
      if (anatomy?.type !== 'note' || thresholds?.type !== 'threshold-list') throw new Error('Missing ASD section');
      expect(anatomy.text).toContain('fossa ovalis');
      expect(anatomy.text).toMatch(/SVC.*IVC/s);
      expect(anatomy.text).toContain('pulmonary venous');
      expect(anatomy.text).toContain('bicaval TEE');
      expect(anatomy.text).toContain('sinus venosus');
      expect(anatomy.text).toMatch(/incomplete|incompletely/);
      expect(anatomy.citation?.locator.figure).toBe('14–16');
      const rimRows = thresholds.values.filter((row) => row.parameter === 'atrial-septal-rim');
      expect(rimRows.length).toBeGreaterThan(0);
      for (const row of rimRows) {
        expect(row.caveats?.join(' ')).toContain('isolated secundum ASD');
        expect(row.caveats?.join(' ')).toContain('normal pulmonary venous connections');
        expect(row.value).toBe(5);
      }
      // The expanded congenital ASD leaf requires renewed specialist review; the unchanged TEE page retains approval.
      expect(t.status).toBe(slug === 'atrial-septal-defect' ? 'draft' : 'published');
    }
  });
});
