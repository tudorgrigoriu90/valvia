import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Topic {
  parent?: string;
  status: string;
  formerPaths?: string[];
  blocks?: {
    id: string;
    text?: string;
    values?: { parameter: string; min?: number; max?: number; value?: number; citation: { source: string } }[];
  }[];
}
const topic = (id: string) =>
  parse(readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8')) as Topic;
describe('SME issues: chamber quantification and navigation', () => {
  it('moves contrast without breaking the previous topic path', () => {
    const t = topic('contrast-echocardiography');
    expect(t.parent).toBe('chamber-size-and-function');
    expect(t.formerPaths).toContain('stress-echocardiography/contrast-echocardiography/');
  });
  it('consolidates redundant aortic pointer with a redirect to actual dimensions', () => {
    expect(topic('normal-aortic-dimensions').formerPaths).toContain(
      'chamber-size-and-function/aortic-root-and-ascending-aorta/',
    );
    expect(() => topic('aortic-root-and-ascending-aorta')).toThrow();
  });
  it('keeps redundant prior sections removed but resets review after the C11 acquisition updates', () => {
    for (const id of ['lv-dimensions-and-volumes', 'lv-global-systolic-function']) {
      expect(topic(id).blocks?.some((b) => b.id === 'method')).toBe(false);
      expect(topic(id).status).toBe('draft');
      expect(topic(id).blocks?.some((b) => b.id === 'lv-acquisition-context')).toBe(true);
    }
  });
  it('distinguishes current AP reference range from historical grade partitions at male 5.2 cm', () => {
    const t = topic('left-atrium');
    const normal = t.blocks?.find((b) => b.id === 'la-ap-diameter-normal');
    expect(normal?.values?.map((v) => [v.min, v.max, v.citation.source])).toEqual([
      [2.7, 3.8, 'ase-eacvi-2015-chamber-quantification'],
      [3, 4, 'ase-eacvi-2015-chamber-quantification'],
    ]);
    const history = t.blocks?.find((b) => b.id === 'la-ap-diameter-historical-grading');
    expect(history?.values?.filter((v) => v.max === 5.2 || v.value === 5.2)).toHaveLength(2);
    expect(t.status).toBe('published');
  });
  it('preserves draft status where substantive clinical content changed after review', () => {
    for (const id of [
      'inferior-vena-cava-and-ra-pressure-estimation',
      'diastolic-parameters',
      'myocardial-deformation',
      'right-atrium',
    ])
      expect(topic(id).status).toBe('draft');
    for (const id of ['lv-wall-thickness-mass-and-geometry', 'left-atrium', 'rv-systolic-function'])
      expect(topic(id).status).toBe('published');
    expect(topic('rv-dimensions').status).toBe('draft');
  });
});
