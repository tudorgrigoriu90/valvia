import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode, Flowchart } from '../../schema/generated/topic';
import { choose, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;

const block = (slug: string, id: string) => {
  const b = topic(slug).blocks?.find((x) => x.id === id);
  if (!b) throw new Error(`Missing ${slug}#${id}`);
  return b;
};
const graph = (slug: string): Flowchart => {
  const b = block(slug, 'algorithm');
  if (b.type !== 'algorithm-reference' || !b.flowchart) throw new Error('Missing algorithm');
  return b.flowchart;
};
function route(flowchart: Flowchart, labels: readonly string[]) {
  let answers: number[] = [];
  for (const label of labels) {
    const current = walkPath(flowchart, answers).current;
    if (current.kind !== 'decision') throw new Error(`No decision for ${label}`);
    const slot = current.branches.findIndex((branch) => branch.label === label);
    if (slot < 0) throw new Error(`Missing option ${label}`);
    answers = choose(flowchart, answers, current.id, slot);
  }
  return walkPath(flowchart, answers);
}
const PH = 'echo-probability-of-ph';
const PR = 'pulmonary-regurgitation-grading';

describe('Independent clinical validation: right heart and congenital defects', () => {
  it('V03: dynamic shunt reversal and LV intolerance are before any favourable PVR strata', () => {
    const b = block('atrial-septal-defect', 'asd-operability');
    if (b.type !== 'criteria-checklist') throw new Error('Missing ASD criteria');
    expect(b.ageApplicability).toBe('adult');
    expect(b.criteria[0].text).toMatch(/Exercise desaturation.*not indicated/);
    expect(b.criteria[0].text).toContain('favourable resting Qp/Qs and PVR do not override');
    expect(b.criteria[1]?.text).toContain('temporary balloon occlusion');
    expect(b.criteria[1]?.text).toContain('complete, fenestrated or no closure');
    expect(b.criteria[2]?.text).toContain('3–5 WU');
    expect(b.criteria[3]?.text).toContain('Exactly 5 WU');
    expect(b.criteria[3]?.text).toContain('falls below 5 WU');
  });
  it.each([
    [2.8, '≤2.8 or not measurable', 'signs-low-trv'],
    [2.85, '>2.8 and <2.9 (unrounded)', 'urgency-unresolved'],
    [2.9, '2.9–3.4', 'signs-mid-trv'],
    [3.4, '2.9–3.4', 'signs-mid-trv'],
    [3.41, '>3.4', 'urgency-high'],
  ] as const)('V16: TRV %s follows its published band or unresolved precision path', (_trv, label, end) => {
    expect(route(graph(PH), [label]).current.id).toBe(end);
  });
  it('V16: precision route does not establish probability; urgent assessment is available immediately and later', () => {
    const ph = graph(PH);
    expect(checkFlowchart(ph)).toEqual([]);
    const p = route(ph, ['>2.8 and <2.9 (unrounded)', 'No, assessed and absent']);
    expect(p.current.id).toBe('probability-unresolved-stop');
    expect(p.steps.some((step) => ['low', 'intermediate', 'high'].includes(step.node.id))).toBe(false);
    expect(route(ph, ['>2.8 and <2.9 (unrounded)', 'Yes, any warning sign']).current.id).toBe('urgent-assessment');
    expect(route(ph, ['Warning signs present — immediate assessment']).current.id).toBe('urgent-assessment');
    const inadequate = route(ph, ['≤2.8 or not measurable', 'Not established', 'Yes, any warning sign']);
    expect(inadequate.current.id).toBe('urgent-assessment');
    expect(JSON.stringify(block('pa-pressure-and-pvr-estimation', 'haemodynamic-grading'))).toContain(
      '≥2.9 m/s, or ≥2.8 m/s with at least two',
    );
  });
  it('V17: indeterminate IVC estimates use corroboration while ventilation bypasses collapse inference', () => {
    const b = block('inferior-vena-cava-and-ra-pressure-estimation', 'rap-from-ivc');
    if (b.type !== 'criteria-checklist') throw new Error('Missing RAP criteria');
    expect(b.criteria[2]?.text).toContain('23 mm with 60% collapse');
    expect(b.criteria[2]?.text).toContain('tricuspid E/e′ >6');
    expect(b.criteria[2]?.text).toContain('<55%');
    expect(b.criteria[2]?.text).toContain('15 mmHg');
    expect(b.criteria[2]?.text).toContain('unresolved uncertainty supports 8 mmHg');
    expect(JSON.stringify(block('inferior-vena-cava-and-ra-pressure-estimation', 'ivc-special'))).toContain(
      'measure RAP invasively',
    );
  });
  it('V20: 60 mm² does not satisfy both 3D VCA criteria and acquisition velocities stay distinct', () => {
    const semiquant = block('tr-severity-grading', 'semiquantitative-grading');
    const esc = block('tr-severity-grading', 'esc-severe-criteria');
    if (semiquant.type !== 'grading-table' || esc.type !== 'threshold-list') throw new Error('Missing TR tables');
    expect(semiquant.values.find((v) => v.parameter === 'vena-contracta-area')).toMatchObject({
      operator: '>',
      value: 0.4,
      unit: 'cm²',
    });
    expect(esc.values.find((v) => v.parameter === 'vena-contracta-area')).toMatchObject({
      operator: '>=',
      value: 75,
      unit: 'mm²',
    });
    expect(JSON.stringify(semiquant)).toContain('28 cm/s');
    expect(JSON.stringify(semiquant)).toContain('30–40 cm/s');
    expect(JSON.stringify(esc)).toContain('20–30 cm/s');
    expect(JSON.stringify(block('transcatheter-tricuspid-therapy-feasibility', 'indication'))).toContain(
      'right heart catheterisation is recommended',
    );
  });
  it('V21: prosthetic and repaired anatomy bypass native grading, and isolated short PHT remains indeterminate', () => {
    const pr = graph(PR);
    expect(checkFlowchart(pr)).toEqual([]);
    expect(route(pr, ['Prosthetic valve']).current.id).toBe('prosthetic-context');
    expect(route(pr, ['Repaired RVOT or uncertain valve/anatomy']).current.id).toBe('congenital-context');
    expect(
      route(pr, [
        'Yes, native valve and appropriate anatomy',
        'Short PHT or early termination with uncertain corroboration',
      ]).current.id,
    ).toBe('indeterminate');
    const context = JSON.stringify(block(PR, 'prosthetic-pr-context'));
    expect(context).toContain('38%');
    expect(context).toContain('>35%');
    expect(context).toContain('>40%');
    expect(JSON.stringify(block(PR, 'doppler-grading'))).toContain('Exactly 0.70 (70%)');
  });
  it('V22: 40/41/42 mm represent 4.0/4.1/4.2 cm with normal 2015 upper bound 41 mm and 2025 mild lower bound 4.1 cm', () => {
    const old = block('rv-dimensions', 'normal-values');
    const modern = block('rv-dimensions', 'ase-2025-grading');
    if (old.type !== 'normal-range-table' || modern.type !== 'grading-table')
      throw new Error('Missing RV grade tables');
    expect(old.values.find((v) => v.parameter === 'rv-basal-diameter')).toMatchObject({ max: 41, unit: 'mm' });
    expect(modern.values.find((v) => v.parameter === 'rv-basal-diameter' && v.grade === 'Mild')).toMatchObject({
      min: 4.1,
      unit: 'cm',
    });
    expect([40, 41, 42].map((v) => v / 10)).toEqual([4, 4.1, 4.2]);
    expect(JSON.stringify(block('rv-dimensions', 'rv-standard-comparison'))).toContain('not interval dilatation');
    expect(topic('rv-dimensions').status).toBe('published');
    expect(topic('rv-dimensions').lastReviewed).toBe('2026-12-23');
  });
  it('V27: cyanotic CHD with absent TR jet retains congenital assessment and no-closure rule', () => {
    const n = block('eisenmenger-and-chd-associated-pah', 'adult-chd-assessment');
    expect(n.ageApplicability).toBe('adult');
    expect(JSON.stringify(n)).toContain('unmeasurable TR jet requires specialist ACHD/PH assessment');
    expect(JSON.stringify(n)).toContain('compartmental oximetry');
    expect(JSON.stringify(n)).toContain('avoid thermodilution');
    expect(JSON.stringify(block('eisenmenger-and-chd-associated-pah', 'eisenmenger-closure'))).toContain(
      'contraindicated',
    );
  });
  it('V28: normal flow and function qualify all numerical table entries; low output does not grade mild', () => {
    const t = block('pulmonary-stenosis-grading', 'severity-grading');
    if (t.type !== 'grading-table') throw new Error('Missing PS table');
    expect(
      t.values.every((v) =>
        v.caveats?.some((c) => c.includes('normal RV systolic function and normal transvalvular flow')),
      ),
    ).toBe(true);
    expect(JSON.stringify(block('pulmonary-stenosis-grading', 'grading-scope'))).toContain(
      'cannot establish mild obstruction',
    );
    expect(JSON.stringify(block('pulmonary-stenosis-grading', 'grading-scope'))).toContain(
      'Vmax 3.5 m/s fits the moderate band',
    );
    expect(JSON.stringify(block('pulmonary-valve-rvot-lesions', 'rvot-grading-context'))).toContain(
      'A low gradient with low flow or impaired RV systolic function does not establish mild obstruction',
    );
  });
});
