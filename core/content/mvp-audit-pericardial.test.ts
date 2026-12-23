import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { everyPath, walkPath } from './decision-path';

const getGraph = (topic: string, id: string): Flowchart => {
  const data = parse(readFileSync(join(import.meta.dirname, '../../content/topics', topic + '.yaml'), 'utf8')) as {
    status: string;
    blocks: { id: string; flowchart?: Flowchart }[];
  };
  expect(data.status).toBe('published');
  const graph = data.blocks.find((block) => block.id === id)?.flowchart;
  if (!graph) throw new Error('Missing audit flowchart: ' + id);
  return graph;
};
const peri = () => getGraph('pericarditis-and-myopericarditis', 'pericarditis-algorithm');
const constriction = () => getGraph('constriction-vs-restriction', 'esc-constriction');

describe('MVP audit C04: acute pericarditis risk', () => {
  it('screens all acute red flags and Table 7 risk at presentation', () => {
    const graph = peri();
    const assessment = walkPath(graph, []).current;
    for (const feature of [
      'subacute onset',
      'associated myocarditis',
      'immunodepression',
      'trauma',
      'oral anticoagulant therapy',
      'effusive–constrictive',
      'right HF',
    ])
      expect(assessment.detail).toContain(feature);
    expect(walkPath(graph, [0]).current.id).toBe('admission');
    expect(walkPath(graph, [2]).current.id).toBe('risk-incomplete');
    expect(walkPath(graph, [3]).current.id).toBe('minor-risk');
    expect(walkPath(graph, [4]).current.id).toBe('close-follow-up');
  });
  it('only a complete initially low-risk assessment permits routine care; treatment response cannot erase red flags', () => {
    const graph = peri();
    expect(walkPath(graph, [1, 0]).current.id).toBe('outpatient-treatment');
    expect(walkPath(graph, [1, 1]).current.id).toBe('admission');
    expect(walkPath(graph, [1, 2, 1]).current.id).toBe('admission');
    expect(walkPath(graph, [1, 2, 3]).current.id).toBe('minor-risk');
    expect(walkPath(graph, [1, 3]).current.id).toBe('risk-incomplete');
    expect(
      everyPath(graph)
        .filter((path) => path.end === 'outpatient-treatment')
        .map((p) => p.answers),
    ).toEqual([[1, 0]]);
  });
});

describe('MVP audit C06: constriction treatment timing', () => {
  it('checks advanced/deteriorating disease before treatment and during monitoring; withholds prolonged trial for unknown stability', () => {
    const graph = constriction();
    expect(walkPath(graph, [0, 0]).current.id).toBe('prompt-specialist');
    expect(walkPath(graph, [0, 2]).current.id).toBe('stability-unresolved');
    expect(walkPath(graph, [0, 1, 0, 0]).current.id).toBe('prompt-specialist');
    expect(walkPath(graph, [0, 1, 0, 2]).current.id).toBe('stability-unresolved');
    expect(walkPath(graph, [0, 1, 2]).current.id).toBe('inflammation-unresolved');
  });
  it('permits monitored therapy in stable potentially reversible disease, with expert assessment of refractory or chronic disease', () => {
    const graph = constriction();
    expect(walkPath(graph, [0, 1, 0, 1, 2]).current.id).toBe('continued-monitoring');
    const chronic = walkPath(graph, [0, 1, 1]).current;
    expect(chronic.id).toBe('pericardiectomy');
    expect(chronic.detail).toMatch(/myocardial involvement.*renal dysfunction.*radiation/);
    expect(walkPath(graph, [0, 1, 0, 1, 0]).current.id).toBe('pericardiectomy');
    expect(walkPath(graph, [0, 1, 0, 1, 1, 0]).current.id).toBe('follow-up-end');
  });
});
