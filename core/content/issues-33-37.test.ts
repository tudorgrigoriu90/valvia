import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './loader';
import { everyPath, walkPath } from './decision-path';

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const topic = (id: string) => {
  const found = bundle.topics.get(id);
  if (found === undefined) throw new Error(`Missing topic ${id}`);
  return found;
};
const block = (topicId: string, blockId: string) => {
  const found = topic(topicId).blocks?.find((item) => item.id === blockId);
  if (found === undefined) throw new Error(`Missing block ${blockId}`);
  return found;
};

describe('SME issues 33–37 (December 2026)', () => {
  it('already has an interactive mean LA pressure pathway (issue 33)', () => {
    const lap = block('diastolic-dysfunction-grading', 'lap-algorithm');
    if (lap.type !== 'algorithm-reference' || lap.flowchart === undefined) throw new Error('No LAP tree');
    expect(everyPath(lap.flowchart).length).toBeGreaterThan(1);
  });

  it('shows each H2FPEF threshold once without removing the cited text (issue 34)', () => {
    const score = block('hfpef-diagnosis', 'h2fpef');
    if (score.type !== 'criteria-checklist') throw new Error('Score reference missing');
    const ph = score.criteria.find((item) => item.text.startsWith('PH:'));
    const pressure = score.criteria.find((item) => item.text.startsWith('Filling pressure:'));
    expect(ph?.text).toContain('> 35 mmHg');
    expect(pressure?.text).toContain('> 9');
    expect(ph?.values).toBeUndefined();
    expect(pressure?.values).toBeUndefined();
    expect(ph?.citation.source).toBe('ase-2025-diastolic-function');
    expect(pressure?.citation.source).toBe('ase-2025-diastolic-function');
    expect(topic('hfpef-diagnosis').status).toBe('published');
  });

  it('organises major and minor criteria before classification and all three imaging algorithms (issue 35)', () => {
    const diagnostic = topic('endocarditis-diagnostic-criteria');
    expect(diagnostic.blocks?.slice(0, 8).map((item) => item.id)).toEqual([
      'criteria-reference',
      'microbiology-major',
      'imaging-major',
      'minor-criteria',
      'ie-classification',
      'nve-algorithm',
      'pve-algorithm',
      'cied-algorithm',
    ]);
    expect(diagnostic.blocks?.filter((item) => item.type === 'algorithm-reference')).toHaveLength(3);
    const minor = block(diagnostic.id, 'minor-criteria');
    expect(minor.type === 'criteria-checklist' && minor.criteria.length).toBe(5);
    const classification = block(diagnostic.id, 'ie-classification');
    if (classification.type !== 'criteria-checklist') throw new Error('Classification reference missing');
    expect(classification.criteria).toHaveLength(3);
    expect(classification.criteria[0]?.text).toContain('at least three minor');
    expect(classification.criteria[1]?.text).toContain('one or two minor');
    expect(classification.criteria[2]?.text).toContain('Incomplete evidence');
  });

  it('distinguishes device-pocket, lung and lead imaging and preserves inconclusive assessments (issue 35)', () => {
    const cied = block('endocarditis-diagnostic-criteria', 'cied-algorithm');
    if (cied.type !== 'algorithm-reference' || cied.flowchart === undefined) throw new Error('No CIED tree');
    const possible = walkPath(cied.flowchart, [1]);
    const workup = possible.steps.find((step) => step.node.id === 'work-up');
    expect(workup?.node.items).toEqual(
      expect.arrayContaining([
        expect.stringContaining('pocket infection'),
        expect.stringContaining('Thoracic CT'),
        expect.stringContaining('lead infection'),
      ]),
    );
    expect(workup?.node.items?.join(' ')).toContain('Class IIb');
    expect(walkPath(cied.flowchart, [1, 0]).current.id).toBe('definite');
    expect(walkPath(cied.flowchart, [1, 1]).current.id).toBe('rejected');
    expect(walkPath(cied.flowchart, [1, 2]).current.id).toBe('still-possible');
    expect(walkPath(cied.flowchart, [1, 3]).current.id).toBe('assessment-incomplete');
    expect(walkPath(cied.flowchart, [3]).current.id).toBe('assessment-incomplete');
    expect(topic('endocarditis-diagnostic-criteria').status).toBe('published');
  });

  it('already supports a non-surgical alternative with explicit additional review (issue 36)', () => {
    const timing = block('endocarditis-surgical-thresholds', 'timing');
    if (timing.type !== 'algorithm-reference' || timing.flowchart === undefined) throw new Error('No timing tree');
    expect(timing.flowchart.parallelStart?.exclusiveTarget).toBe('other-surgical-indication');
    expect(walkPath(timing.flowchart, [5, 1]).current.id).toBe('surveillance');
    expect(topic('endocarditis-surgical-thresholds').status).toBe('published');
  });

  it('renders the ESC echocardiography role as individual recommendations and retains SME-approved CIED details (issue 37)', () => {
    const role = block('endocarditis-tte-tee-indications', 'echo-recommendations');
    if (role.type !== 'criteria-checklist') throw new Error('No role checklist');
    expect(role.criteria).toHaveLength(9);
    expect(role.criteria.every((item) => item.citation.locator.table === 'Recommendation Table 5')).toBe(true);
    expect(role.criteria.map((item) => item.text).join(' ')).toContain('5–7 days');
    expect(block('endocarditis-tte-tee-indications', 'cied-imaging').type).toBe('note');
    expect(topic('endocarditis-tte-tee-indications').status).toBe('published');
  });
});
