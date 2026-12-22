import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './loader';
import { everyPath, walkPath } from './decision-path';
import { chooseParallelStart } from './parallel-start';

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const topic = bundle.topics.get('endocarditis-surgical-thresholds');
const block = topic?.blocks?.find((entry) => entry.id === 'timing');
if (block?.type !== 'algorithm-reference' || block.flowchart === undefined)
  throw new Error('Missing IE timing algorithm');
const graph = block.flowchart;

describe('IE surgical timing adaptation (issue #36)', () => {
  it('keeps the ESC paths and only offers the adaptation after explicit None + No', () => {
    expect(topic?.status).toBe('draft');
    const end = everyPath(graph).filter((path) => path.end === 'surveillance');
    expect(end).toEqual([{ answers: [3, 1], end: 'surveillance' }]);
    expect(walkPath(graph, [3]).complete).toBe(false);
    expect(walkPath(graph, [3, 0]).current.id).toBe('team-review');
    expect(walkPath(graph, [3, 2]).current.id).toBe('assessment-incomplete');
    const surveillance = walkPath(graph, [3, 1]).current;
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
    const check = walkPath(graph, [3]);
    expect(check.current.detail).toContain('early prosthetic valve endocarditis');
    expect(walkPath(graph, [3, 0]).current.detail).toContain('six months');
    expect(graph.parallelStart?.referenceLinks?.map((link) => link.label)).toEqual(
      expect.arrayContaining([expect.stringContaining('Table 12'), expect.stringContaining('Table 19')]),
    );
  });
});
