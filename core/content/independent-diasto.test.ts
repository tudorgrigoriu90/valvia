import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { choose, walkPath } from './decision-path';

function graph(topic: string, id: string): Flowchart {
  const page = parse(readFileSync(join(import.meta.dirname, '../../content/topics', topic + '.yaml'), 'utf8')) as {
    blocks: { id: string; flowchart?: Flowchart }[];
  };
  const flow = page.blocks.find((block) => block.id === id)?.flowchart;
  if (!flow) throw new Error('Missing algorithm ' + id);
  return flow;
}

describe('Independent clinical validation — diastology', () => {
  const hf = graph('hfpef-diagnosis', 'hfpef-algorithm');
  const af = graph('diastolic-special-populations', 'af-lap-pathway');
  const afterExclusions = [0, 0, 0, 0];
  const afPrefix = [...afterExclusions, 1];
  const sinusPrefix = [...afterExclusions, 0];

  it('V04: AF uses the exact Figure 8 count, separately from Table 7', () => {
    const signs = ['E ≥100 cm/s', 'septal E/e′ >11', 'TRV >2.8 m/s', 'PASP >35 mmHg', 'DT ≤160 ms'];
    for (const sign of signs) {
      expect(hf.nodes.find((node) => node.id === 'af-signs')?.detail).toContain(sign);
      expect(af.nodes.find((node) => node.id === 'af-signs')?.detail).toContain(sign);
    }
    const ancillary = ['LARS <18%', 'pulmonary venous S/D <1', 'BMI >30 kg/m²'];
    for (const sign of ancillary) {
      expect(hf.nodes.find((node) => node.id === 'af-ancillary')?.detail).toContain(sign);
      expect(af.nodes.find((node) => node.id === 'ancillary')?.detail).toContain(sign);
    }
    expect(hf.nodes.find((node) => node.id === 'af-signs')?.detail).toContain(
      'Table 7 indicators (septal E/e′ ≥11, DT <160 ms in reduced EF)',
    );
    // Synthetic example from audit: E 110, septal E/e′ 12, TRV 2.7, PASP 32, DT 180 (two);
    // LARS 16%, PV S/D 1.1 and BMI 27 (one). No resting positive result.
    const ambiguous = walkPath(hf, [...afPrefix, 1, 1]);
    expect(ambiguous.steps.map((step) => step.node.id)).toContain('af-indeterminate');
    expect(ambiguous.current.id).toBe('exercise');
    expect(ambiguous.steps.map((step) => step.node.id)).not.toContain('hfpef-rest-af');
    expect(walkPath(af, [0, 1, 1]).current.id).toBe('indeterminate');
    expect(walkPath(hf, [...afPrefix, 2]).current.id).toBe('hfpef-rest-af');
    expect(walkPath(hf, [...afPrefix, 1, 2]).current.detail).toContain('moderate accuracy');
    expect(walkPath(hf, [...sinusPrefix, 0]).current.id).toBe('hfpef-rest-sinus');
    expect(walkPath(hf, [...afterExclusions, 2]).current.id).toBe('method-unresolved');
    const changed = choose(hf, [...afPrefix, 2], 'lap-method', 2);
    expect(walkPath(hf, changed).steps.map((step) => step.node.id)).not.toContain('hfpef-rest-af');
  });

  it('V08: absolute pressures below threshold plus slope 2.5 remain discordant, not negative', () => {
    const rhc = [...sinusPrefix, 1, 4];
    expect(walkPath(hf, [...rhc, 2]).current.id).toBe('rhc-slope');
    expect(walkPath(hf, [...rhc, 2]).current.detail).toContain('2.5 mmHg·min/L');
    expect(walkPath(hf, [...rhc, 2, 1]).current.id).toBe('rhc-discordant');
    expect(walkPath(hf, [...rhc, 2, 2]).current.id).toBe('no-result');
    expect(walkPath(hf, [...rhc, 2, 0]).current.id).toBe('non-cardiac');
    expect(walkPath(hf, [...rhc, 3]).current.id).toBe('rest-only');
    expect(walkPath(hf, [...rhc, 1]).current.id).toBe('hfpef');
    expect(walkPath(hf, [...rhc, 5]).current.id).toBe('rhc-discordant');
  });

  it('V09: setting exclusion prevents grading even if further answers are supplied', () => {
    for (const [topic, id] of [
      ['diastolic-dysfunction-grading', 'lap-algorithm'],
      ['diastolic-special-populations', 'af-lap-pathway'],
      ['diastolic-special-populations', 'ph-lap-pathway'],
      ['diastolic-special-populations', 'mac-lap-pathway'],
      ['hfpef-diagnosis', 'hfpef-algorithm'],
    ] as const) {
      const flow = graph(topic, id);
      for (const choice of [1, 2]) {
        const path = walkPath(flow, [choice, 0, 1, 0]);
        expect(path.current.id).toBe('outside-setting');
        expect(path.answers).toEqual([choice]);
      }
    }
    const sinus = graph('diastolic-dysfunction-grading', 'lap-algorithm');
    expect(walkPath(sinus, [0, 0, 1, 0]).current.id).toBe('grade-1');
  });
});
