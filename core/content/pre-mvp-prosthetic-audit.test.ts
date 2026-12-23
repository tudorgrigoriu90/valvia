import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';
import { choose, explorePaths, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;

describe.each(['aortic', 'mitral'])('A11 prosthetic %s regurgitation', (valve) => {
  const page = topic(`prosthetic-${valve}-valve-regurgitation-grading`);
  const block = page.blocks?.find((entry) => entry.id === 'integration-algorithm');
  if (block?.type !== 'algorithm-reference' || block.flowchart === undefined) throw new Error('Missing algorithm');
  const chart = block.flowchart;
  const end = (answers: number[]) => walkPath(chart, answers).current.id;

  it('requires an adequate study before a grade is available, and has recorded clinical approval', () => {
    expect(page.status).toBe('published');
    expect(checkFlowchart(chart)).toEqual([]);
    const traversals = explorePaths(chart);
    expect(traversals.deadEnds).toEqual([]);
    expect(
      traversals.paths.every(
        ({ answers, end }) =>
          ['indeterminate', 'physiological-jets', 'pvl-evaluation'].includes(end) || answers[0] === 0,
      ),
    ).toBe(true);
    expect(end([])).toBe('reliability');
    expect(end([1])).toBe('indeterminate');
    expect(end([2])).toBe('indeterminate');
    expect(end([0, 3])).toBe('indeterminate');
  });

  it.each([
    [0, 'mild'],
    [2, 'severe'],
  ])('keeps reliable direct grade but stops incomplete and discordant counts (%s)', (branch, grade) => {
    expect(end([0, branch, 0])).toBe(grade);
    expect(end([0, branch, 2])).toBe('indeterminate'); // 0–1 criteria/insufficient count
    expect(end([0, branch, 3])).toBe('indeterminate'); // shadowing/discordance identified at count
    expect(end(choose(chart, [0, branch, 0], 'reliability', 1))).toBe('indeterminate');
    expect(walkPath(chart, choose(chart, [0, branch, 0], 'reliability', 1)).steps).toHaveLength(2);
  });

  it('retains the quantitative path but never assigns a grade to an unresolved quantitative assessment', () => {
    expect(end([0, 1, 0])).toBe('mild');
    expect(end([0, 1, 2])).toBe('severe');
    expect(end([0, 1, 3])).toBe('indeterminate');
    expect(end([0, 1, 1, 0])).toBe('severe');
    expect(end([0, 1, 1, 1])).toBe('moderate');
    expect(end([0, 1, 1, 2])).toBe('indeterminate');
    const endpoint = chart.nodes.find((node) => node.id === 'indeterminate');
    expect(endpoint?.detail).toContain('TEE');
    expect(endpoint?.detail).toContain('CMR');
    expect(endpoint?.detail).toContain('CT');
  });
});

describe('A14 and A21 source scope and boundaries', () => {
  it('retains Table 19 thresholds and a distinct strict postimplant ViV/ViR measure', () => {
    const page = topic('prosthetic-tricuspid-and-pulmonary-valves');
    const getValues = (id: string) => {
      const block = page.blocks?.find((entry) => entry.id === id);
      if (block?.type !== 'threshold-list') throw new Error('Missing threshold list');
      return block.values;
    };
    expect(page.status).toBe('published');
    const bio = getValues('tricuspid-stenosis-bioprosthetic').find(
      (value) => value.parameter === 'tricuspid-mean-gradient',
    );
    const mechanical = getValues('tricuspid-stenosis-mechanical').find(
      (value) => value.parameter === 'tricuspid-mean-gradient',
    );
    expect(bio).toMatchObject({ operator: '>=', value: 9, citation: { locator: { table: '19', page: '36' } } });
    expect(mechanical).toMatchObject({ operator: '>=', value: 6 });
    expect(bio?.caveats?.join(' ')).toContain('do not apply this isolated threshold');
    const post = getValues('tricuspid-stenosis-viv-vir')[0];
    expect(post).toMatchObject({ operator: '>', value: 10, citation: { locator: { page: '38' } } });
    expect(post.caveats?.join(' ')).toContain('9.5 nor exactly 10 mmHg');
    expect(post.caveats?.join(' ')).toContain('11 mmHg');
    expect(post.caveats?.join(' ')).toContain('does not exclude dysfunction');
  });

  it('preserves Table 11 overlaps and gap without forcing a grade', () => {
    const page = topic('prosthetic-mitral-valve-obstruction-grading');
    const grading = page.blocks?.find((entry) => entry.id === 'stenosis-grading');
    if (grading?.type !== 'grading-table') throw new Error('Missing grading table');
    expect(page.status).toBe('published');
    expect(grading.values.filter((value) => value.parameter === 'mitral-peak-velocity')).toMatchObject([
      { operator: '<', value: 1.9 },
      { operator: 'range', min: 1.9, max: 2.5 },
      { operator: '>=', value: 2.5 },
    ]);
    expect(grading.values.filter((value) => value.parameter === 'mitral-mean-gradient')).toMatchObject([
      { operator: '<=', value: 5 },
      { operator: 'range', min: 6, max: 10 },
      { operator: '>', value: 10 },
    ]);
    expect(grading.values.filter((value) => value.parameter === 'prosthetic-eoa')).toMatchObject([
      { operator: '>=', value: 2 },
      { operator: 'range', min: 1, max: 2 },
      { operator: '<', value: 1 },
    ]);
    for (const [parameter, boundary] of [
      ['mitral-peak-velocity', '2.5 m/s'],
      ['mitral-mean-gradient', 'between 5 and 6 mmHg'],
      ['prosthetic-eoa', '2.0 cm²'],
    ] as const) {
      const rows = grading.values.filter((value) => value.parameter === parameter);
      expect(rows).toHaveLength(3);
      expect(rows.every((value) => value.caveats?.join(' ').includes(boundary))).toBe(true);
    }
    const note = page.blocks?.find((entry) => entry.id === 'stenosis-source-boundaries');
    if (note?.type !== 'note') throw new Error('Missing boundary caveat');
    expect(note.text).toContain('5.5 mmHg');
    expect(note.text).toContain('not a basis for a unique grade');
  });
});
