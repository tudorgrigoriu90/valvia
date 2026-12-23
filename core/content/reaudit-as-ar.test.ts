import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart, TopicNode } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

function topic(id: string): TopicNode {
  return parse(readFileSync(join(import.meta.dirname, '../../content/topics/' + id + '.yaml'), 'utf8')) as TopicNode;
}
function graph(id: string): Flowchart {
  const block = topic(id).blocks?.find((b) => b.id === 'algorithm');
  if (block?.type !== 'algorithm-reference' || !block.flowchart) throw new Error('Missing algorithm');
  return block.flowchart;
}
function route(figure: Flowchart, labels: string[]) {
  let answers: number[] = [0];
  for (const label of labels) {
    const current = walkPath(figure, answers).current;
    if (current.kind !== 'decision') throw new Error('Not a decision: ' + current.id);
    const branch = current.branches.findIndex((entry) => entry.label === label);
    if (branch < 0) throw new Error('Missing choice ' + label + ' at ' + current.id);
    answers = choose(figure, answers, current.id, branch);
  }
  return walkPath(figure, answers);
}
const ar = graph('aortic-regurgitation-intervention-thresholds');
const as = graph('asymptomatic-severe-as');
const noRoot = 'No — assessed, no independent indication';
const cabg = 'CABG planned (other surgery not confirmed)';
const ascending = 'Ascending aortic surgery planned (other surgery not confirmed)';
const noBp = 'No — no qualifying fall (including exactly 20 mmHg)';
const bp21 = 'Yes — sustained drop >20 mmHg';
const predicates = {
  high: 'Severe concordant high-gradient AS (mean gradient ≥40 mmHg and Vmax ≥4 m/s)',
  reduced: 'Confirmed severe low-flow low-gradient AS (SVi ≤35 mL/m² and mean gradient <40 mmHg) with LVEF <50%',
  preserved: 'Confirmed severe low-flow low-gradient AS (SVi ≤35 mL/m² and mean gradient <40 mmHg) with LVEF ≥50%',
};
const modes = {
  ordinary: 'All remaining candidates for a bioprosthesis (excluding separately specified special techniques)',
  alt: 'Unsuitable for surgery and transfemoral access, alternative TAVI access feasible',
  bicuspid: 'Severe bicuspid AS with increased surgical risk and suitable anatomy',
};
const nodeIds = (p: ReturnType<typeof route>) => p.steps.map(({ node }) => node.id);

describe('B01: concomitant surgery for severe AR', () => {
  it.each([
    [cabg, 'concomitant-cabg'],
    [ascending, 'concomitant-ascending'],
    ['CABG and ascending aortic surgery planned', 'concomitant-both'],
  ])('preserves %s independently of symptoms and ventricular triggers', (label, id) => {
    const result = route(ar, [noRoot, 'Yes', label, 'No — assessed']);
    const indication = result.steps.find(({ node }) => node.id === id)?.node;
    expect(indication).toMatchObject({ recommendationClass: 'I', levelOfEvidence: 'C' });
    expect(result.current.id).toBe('concomitant-review');
    expect(nodeIds(result)).not.toContain('follow-up');
    const independent = route(ar, [noRoot, 'Yes', label, 'Yes — symptoms or qualifying LV measurement']);
    expect(nodeIds(independent)).toContain(id);
    expect(independent.steps.find(({ node }) => node.id === 'concomitant-independent')?.node).toMatchObject({
      recommendationClass: 'I',
      levelOfEvidence: 'B',
    });
  });
  it('only reaches follow-up when surgery plans are established absent; uncertainty stays unresolved', () => {
    const negative = route(ar, [
      noRoot,
      'Yes',
      'None of the three operations planned (including catheter-only)',
      'No',
      'No',
      'No',
      'No symptoms and preserved exercise capacity documented',
    ]);
    expect(negative.current.id).toBe('follow-up');
    const unknown = route(ar, [noRoot, 'Yes', 'No qualifying operation confirmed; plans uncertain', 'No — assessed']);
    expect(unknown.current).toMatchObject({ id: 'concomitant-review', stop: true });
    expect(nodeIds(unknown)).not.toContain('concomitant-cabg');
    const stillIndicated = route(ar, [
      noRoot,
      'Yes',
      'No qualifying operation confirmed; plans uncertain',
      'Yes — symptoms or qualifying LV measurement',
    ]);
    expect(nodeIds(stillIndicated)).toContain('concomitant-independent');
  });
  it('does not extrapolate severe AR Class I C to moderate AR and retains the independent root indication', () => {
    const moderate = route(ar, [noRoot, 'No', 'Yes']);
    expect(moderate.current.id).toBe('nonsevere-concomitant-review');
    expect(moderate.steps.every(({ node }) => node.levelOfEvidence !== 'C')).toBe(true);
    const root = route(ar, ['Yes', 'Yes', 'Yes', 'CABG and ascending aortic surgery planned', 'Yes']);
    expect(nodeIds(root)).toContain('root-both');
    expect(root.current.id).toBe('vsarr-av-repair');
  });
  it('editing the original plan clears the established concomitant indication and downstream result', () => {
    const original = route(ar, [noRoot, 'Yes', cabg, 'No — assessed']);
    const changed = choose(ar, original.answers, 'concomitant-surgery', 3);
    const resulting = walkPath(ar, changed);
    expect(resulting.current.id).toBe('symptoms');
    expect(resulting.steps.some(({ node }) => node.id === 'concomitant-cabg')).toBe(false);
  });
});

describe('B04: exercise BP and low-risk indications', () => {
  it('strict >20 BP fall gives IIa C without a low-risk gate, no routine surveillance', () => {
    const positive = route(as, ['No', 'No', bp21, 'Yes', modes.bicuspid]);
    expect(positive.steps.find(({ node }) => node.id === 'exercise-bp-indication')?.node).toMatchObject({
      recommendationClass: 'IIa',
      levelOfEvidence: 'C',
    });
    expect(nodeIds(positive)).not.toContain('procedural-risk');
    expect(positive.current.id).toBe('bicuspid-tavi');
    const negative = route(as, [
      'No',
      'No',
      noBp,
      'Yes',
      'None — assessed, including nonqualifying BNP',
      'No qualifying BP fall and surveillance appropriate',
    ]);
    expect(negative.current.id).toBe('surveillance');
    expect(nodeIds(negative)).not.toContain('exercise-bp-indication');
  });
  it('keeps low-risk gates and explicitly requires repeat, unexplained age-/sex-adjusted BNP', () => {
    const bnp = 'Repeated unexplained BNP or NT-proBNP >3 times age- and sex-adjusted normal';
    const base = ['No', 'No', noBp, 'Yes'];
    const positive = route(as, [...base, bnp, 'Yes']);
    expect(positive.steps.find(({ node }) => node.id === 'intervention')?.node).toMatchObject({
      recommendationClass: 'IIa',
      levelOfEvidence: 'B',
    });
    const higherRisk = route(as, [...base, bnp, 'No', 'No qualifying BP fall and surveillance appropriate']);
    expect(nodeIds(higherRisk)).not.toContain('intervention');
    expect(route(as, [...base, 'Uncertain or only a single elevated BNP']).current.id).toBe('marker-review');
    expect(route(as, ['No', 'No', noBp, 'No or uncertain']).current.id).toBe('marker-review');
    expect(
      route(as, [
        'No',
        'No',
        'Not assessed or uncertain',
        'Yes',
        'None — assessed, including nonqualifying BNP',
        'Exercise BP response unresolved',
      ]).current.id,
    ).toBe('marker-review');
  });
  it('no completed exercise-positive path ends in surveillance; revisions clear earlier indications', () => {
    const positive = everyPath(as).filter(({ answers }) =>
      nodeIds(walkPath(as, answers)).includes('exercise-bp-indication'),
    );
    expect(positive.length).toBeGreaterThan(0);
    expect(positive.some(({ end }) => end === 'surveillance')).toBe(false);
    const result = route(as, ['No', 'No', bp21, 'Yes', modes.ordinary]);
    const edit = walkPath(as, choose(as, result.answers, 'exercise-bp', 1));
    expect(edit.current.id).toBe('preserved-ef');
    expect(nodeIds(edit)).not.toContain('exercise-bp-indication');
    expect(nodeIds(edit)).not.toContain('savr-or-tavi');
  });
});

describe('B05: indication and mode classes are independent', () => {
  it.each([
    [predicates.high, 'symptomatic-high-gradient', 'I'],
    [predicates.reduced, 'symptomatic-low-ef', 'I'],
    [predicates.preserved, 'symptomatic-preserved-ef', 'IIa'],
  ])('keeps the phenotype-specific indication class before separate mode', (phenotype, id, cls) => {
    const result = route(as, ['Yes', phenotype, 'Yes', modes.ordinary]);
    expect(result.steps.find(({ node }) => node.id === id)?.node).toMatchObject({
      recommendationClass: cls,
      levelOfEvidence: 'B',
    });
    expect(result.current).toMatchObject({ id: 'savr-or-tavi', recommendationClass: 'I', levelOfEvidence: 'B' });
    expect(result.current.text).toContain('mode of intervention');
  });
  it('specific TAVI techniques retain their own recommendation classes; unknown phenotype and benefit withhold mode', () => {
    expect(route(as, ['Yes', predicates.preserved, 'Yes', modes.bicuspid]).current).toMatchObject({
      id: 'bicuspid-tavi',
      recommendationClass: 'IIb',
      levelOfEvidence: 'B',
    });
    expect(route(as, ['Yes', predicates.high, 'Yes', modes.alt]).current).toMatchObject({
      id: 'non-transfemoral-tavi',
      recommendationClass: 'IIa',
      levelOfEvidence: 'B',
    });
    expect(route(as, ['Yes', 'Phenotype or severity unresolved / other pattern']).current).toMatchObject({
      id: 'symptomatic-review',
      stop: true,
    });
    expect(route(as, ['Yes', predicates.high, 'No or uncertain']).current).toMatchObject({
      id: 'benefit-review',
      stop: true,
    });
    expect(
      route(as, ['Yes', predicates.high, 'Yes', 'Eligibility not established or overlapping special categories'])
        .current,
    ).toMatchObject({ id: 'mode-review', stop: true });
  });
  it('all amended pages have recorded clinical review and valid graphs', () => {
    expect(checkFlowchart(ar)).toEqual([]);
    expect(checkFlowchart(as)).toEqual([]);
    for (const id of ['asymptomatic-severe-as', 'tavi-imaging']) {
      expect(topic(id).status).toBe('published');
      expect(topic(id).lastReviewed).toBe('2026-12-23');
    }
    for (const id of ['aortic-regurgitation-intervention-thresholds', 'paradoxical-low-flow-low-gradient-as']) {
      expect(topic(id).status).toBe('published');
      expect(topic(id).lastReviewed).toBe('2026-12-23');
    }
  });
});
