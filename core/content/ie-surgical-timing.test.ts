import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './loader';
import { choose, everyPath, walkPath } from './decision-path';
import { chooseParallelStart } from './parallel-start';

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const topic = bundle.topics.get('endocarditis-surgical-thresholds');
const block = topic?.blocks?.find((entry) => entry.id === 'timing');
if (block?.type !== 'algorithm-reference' || block.flowchart === undefined)
  throw new Error('Missing IE timing algorithm');
const graph = block.flowchart;

describe('IE surgical timing adaptation (issue #36 and audit A02–A04/A09)', () => {
  it('keeps the ESC paths and only offers the adaptation after explicit None + No', () => {
    expect(topic?.status).toBe('published');
    const end = everyPath(graph).filter((path) => path.end === 'surveillance');
    expect(end).toEqual([{ answers: [5, 1], end: 'surveillance' }]);
    expect(walkPath(graph, [5]).complete).toBe(false);
    expect(walkPath(graph, [5, 0]).current.id).toBe('team-review');
    expect(walkPath(graph, [5, 2]).current.id).toBe('assessment-incomplete');
    const surveillance = walkPath(graph, [5, 1]).current;
    expect(surveillance.recommendationClass).toBeUndefined();
    expect(surveillance.detail).toContain('Valvia adaptation');
  });
  it('reaches urgent surgery with echo-based poor tolerance or local progression despite cleared cultures', () => {
    const hf = walkPath(graph, [0, 1, 0]);
    expect(hf.current.id).toBe('urgent-class-i');
    expect(hf.steps.find((step) => step.node.id === 'haemodynamic-tolerance')?.node.detail).toContain(
      'without symptomatic HF',
    );
    const infection = walkPath(graph, [1, 0]);
    expect(infection.current.id).toBe('urgent-class-i');
    expect(infection.steps.find((step) => step.node.id === 'local-complications')?.node.detail).toContain(
      'cleared blood cultures',
    );
  });
  it('keeps emergency and embolic branches independently selectable', () => {
    const config = graph.parallelStart;
    expect(config?.exclusiveTarget).toBe('other-surgical-indication');
    expect(config?.outcomeOrder[0]).toBe('emergency-surgery');
    expect(chooseParallelStart(['shock'], 'emboli-despite-therapy', true, 'other-surgical-indication')).toEqual([
      'shock',
      'emboli-despite-therapy',
    ]);
    expect(walkPath({ ...graph, start: 'shock' }, [0]).current.id).toBe('emergency-surgery');
    expect(walkPath({ ...graph, start: 'emboli-despite-therapy' }, [0]).current.id).toBe('urgent-class-i');
  });
  it('flags additional indications before allowing surveillance', () => {
    const check = walkPath(graph, [5]);
    expect(check.current.detail).toContain('early prosthetic valve endocarditis');
    expect(walkPath(graph, [5, 0]).current.detail).toContain('six months');
    expect(graph.parallelStart?.referenceLinks?.map((link) => link.label)).toEqual(
      expect.arrayContaining([expect.stringContaining('Table 12'), expect.stringContaining('Table 19')]),
    );
  });
});

describe('IE pre-MVP safety regressions', () => {
  const path = (start: string, answers: number[]) => walkPath({ ...graph, start }, answers);
  it('does not infer an infection recommendation when local complications, prolonged cultures and sepsis are negative', () => {
    const negative = path('local-complications', [1, 1, 1]);
    expect(negative.current.id).toBe('unresolved-infection');
    expect(negative.current.recommendationClass).toBeUndefined();
    expect(negative.current).toMatchObject({ stop: true });
    expect(path('local-complications', [1, 1, 0, 0, 0]).current.id).toBe('urgent-class-iia');
    expect(path('local-complications', [1, 0, 0, 0]).current.id).toBe('urgent-class-iia');
    for (const answers of [
      [1, 1, 0, 1],
      [1, 1, 0, 2],
      [1, 0, 0, 1],
      [1, 0, 0, 2],
    ]) {
      expect(path('local-complications', answers).current.id).toBe('unresolved-infection');
    }
  });
  it('keeps formal organism-specific PVE and fungal/multiresistant indication scope distinct', () => {
    for (const organism of [0, 1]) {
      expect(path('fungal-multiresistant', [organism]).current.recommendationClass).toBe('I');
      expect(path('pve-status', [0, organism]).current.id).toBe('pve-organism-class-iia');
      expect(path('pve-status', [0, organism]).current.recommendationClass).toBe('IIa');
    }
    expect(path('pve-status', [1]).current.recommendationClass).toBeUndefined();
    expect(path('pve-status', [2]).current.recommendationClass).toBeUndefined();
    expect(path('fungal-multiresistant', [2]).current.recommendationClass).toBeUndefined();
    expect(path('fungal-multiresistant', [3]).current.recommendationClass).toBeUndefined();
  });
  it('uses the low operative risk requirement only for isolated preventive surgery', () => {
    const e = (answers: number[]) => path('emboli-despite-therapy', answers).current;
    expect(e([1, 1, 0, 0]).id).toBe('urgent-class-iib');
    for (const [size, expected] of [
      [9, 'unresolved-embolic-risk'],
      [10, 'urgent-class-iib'],
      [12, 'urgent-class-iib'],
    ] as const) {
      // Valvia asks a clinical question rather than calculating size: the reader answers at the stated threshold.
      expect(e(size >= 10 ? [1, 1, 0, 0] : [1, 1, 1]).id).toBe(expected);
    }
    expect(e([1, 1, 0, 0]).text).toContain('may be considered');
    expect(e([1, 1, 0, 1]).recommendationClass).toBeUndefined();
    expect(e([1, 1, 0, 2]).recommendationClass).toBeUndefined();
    expect(e([1, 1, 1]).recommendationClass).toBeUndefined();
    expect(e([0]).recommendationClass).toBe('I');
    expect(e([1, 0]).recommendationClass).toBe('I');
    const first = graph.nodes.find((node) => node.id === 'emboli-despite-therapy');
    expect(first?.text).toContain('persistent aortic or mitral vegetation ≥10 mm');
    expect(graph.nodes.find((node) => node.id === 'no-embolus')?.text).toContain('≥10 mm');
    expect(choose({ ...graph, start: 'emboli-despite-therapy' }, [1, 1, 0, 0], 'no-embolus', 2)).toEqual([1, 1, 2]);
  });
  it('preserves the underlying indications but qualifies timing after neurological events', () => {
    const qualifier = graph.parallelStart?.qualifier;
    expect(qualifier?.options[0]?.label).toMatch(/unknown/i);
    expect(qualifier?.options.find((option) => option.label === 'Transient ischaemic attack (TIA)')?.detail).toContain(
      'without delay',
    );
    expect(qualifier?.options.find((option) => option.label === 'Intracranial haemorrhage')?.detail).toContain(
      'No fixed deadline',
    );
    expect(qualifier?.options.find((option) => option.label === 'Intracranial haemorrhage')?.detail).toContain(
      'Escalate haemodynamic instability immediately',
    );
    expect(path('shock', [0]).current.id).toBe('emergency-surgery');
    expect(
      graph.nodes
        .filter((node) => node.kind === 'outcome' && node.recommendationClass !== undefined)
        .every((node) => !node.text.includes('(3–5 days)')),
    ).toBe(true);
  });
});

describe('C03 independent surgical PVE assessment', () => {
  it('distinguishes Table 19 Class I C from Table 12 organism timing and gates surveillance', () => {
    const independent = graph.parallelStart?.independentCheck;
    expect(independent).toMatchObject({
      target: 'early-pve-check',
      gate: { outcome: 'surveillance', requires: 'early-pve-excluded' },
    });
    const check = (answer: number) => walkPath({ ...graph, start: 'early-pve-check' }, [answer]).current;
    expect(check(0)).toMatchObject({
      id: 'early-pve-class-i',
      recommendationClass: 'I',
      levelOfEvidence: 'C',
    });
    expect(check(0).text).toContain('timing not specified by Table 19');
    expect(check(0).detail).toContain('Table 17 neurological timing');
    for (const [index, outcome] of [
      [1, 'early-pve-excluded'],
      [2, 'early-pve-excluded'],
      [3, 'early-pve-transcatheter'],
      [4, 'early-pve-unknown'],
    ] as const) {
      expect(check(index).id).toBe(outcome);
      expect(check(index).recommendationClass).toBeUndefined();
    }
    const order: readonly string[] = graph.parallelStart?.outcomeOrder ?? [];
    expect(order.indexOf('early-pve-class-i')).toBeGreaterThan(order.indexOf('emergency-surgery'));
    expect(order.indexOf('early-pve-class-i')).toBeLessThan(order.indexOf('pve-organism-class-iia'));
  });
});
