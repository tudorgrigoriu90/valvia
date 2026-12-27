import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Value {
  parameter: string;
  grade?: string;
  operator: string;
  min?: number;
  max?: number;
  value?: number;
  caveats?: string[];
}
interface Block {
  id: string;
  text?: string;
  values?: Value[];
  citation?: { source: string; locator: { figure?: string; table?: string; section?: string } };
}
interface Topic {
  status: string;
  lastReviewed?: string;
  blocks: Block[];
}
const topic = (id: string) =>
  parse(readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8')) as Topic;
const block = (id: string, key: string) => {
  const b = topic(id).blocks.find((b) => b.id === key);
  if (!b) throw new Error(id + '#' + key + ' missing');
  return b;
};

describe('Pre-MVP multimodality safety and source boundaries', () => {
  it('A15 a negative pre-implant PFO assessment cannot exclude post-implant shunting', () => {
    const b = block('left-ventricular-assist-devices', 'peri-implant-shunt');
    expect(b.text).toMatch(/Before implantation assess the interatrial septum/);
    expect(b.text).toMatch(/shunt direction.*early after separation from cardiopulmonary bypass/);
    expect(b.text).toMatch(
      /LV unloading.*unmask.*negative preimplantation study does not exclude subsequent right-to-left shunting/i,
    );
    expect(b.text).toMatch(/hypoxaemia.*reassessment/);
    expect(b.citation?.source).toBe('ase-2024-lvad-tmcs');
  });
  it('A16 normal branch velocities cannot establish coronary or neoaortic health', () => {
    for (const row of block('transposition', 'after-arterial-switch').values ?? []) {
      expect(row.caveats?.join(' ')).toContain('Normal branch velocities alone do not exclude coronary');
    }
    const b = block('transposition', 'arterial-switch-surveillance');
    expect(b.text).toMatch(/both ventricles.*regional function.*both outflow tracts and anastomoses.*neoaortic root/);
    expect(b.text).toMatch(
      /branch pulmonary arteries.*coronary origins and flow.*may not adequately establish coronary patency/,
    );
    expect(b.text).toMatch(/New regional LV dysfunction despite normal branch PA velocities warrants assessment/);
    expect(b.citation?.locator.table).toBe('5');
    const complementary = block('transposition', 'arterial-switch-multimodality');
    expect(complementary.text).toMatch(/CMR.*volumes and function, flow.*CT can resolve.*coronary/);
    expect(complementary.citation?.locator.table).toBe('8');
  });
  it('A17 abnormal BP response is not a standalone ICD indication in lower-risk HCM or a paediatric SCD marker', () => {
    expect(block('hcm-sudden-death-risk-markers', 'esc-other-markers').text).toMatch(
      /not a primary-prevention ICD indication/,
    );
    const b = block('hcm-sudden-death-risk-markers', 'exercise-bp-risk-limitations');
    expect(b.text).toContain('rise of less than 20 mmHg');
    expect(b.text).toContain('fall of more than 20 mmHg');
    expect(b.text).toMatch(/Evidence does not establish an increased SCD risk from this sign in children/);
    expect(b.text).toMatch(/not recommended as a primary-prevention ICD indication for low- or intermediate-risk HCM/);
    expect(b.citation?.locator.section).toBe('7.1.5.4');
  });
  for (const id of ['tee-guidance-of-mitral-teer', 'tee-after-transcatheter-interventions']) {
    it('A18 distinguishes uncomplicated left-to-right from potentially consequential shunting: ' + id, () => {
      const b = block(id, 'iatrogenic-atrial-septal-defect');
      expect(b.text).toMatch(
        /size and shape, colour Doppler shunt direction, RV function, TR and haemodynamic consequences/,
      );
      expect(b.text).toMatch(
        /small, uncomplicated left-to-right shunt does not imply a closure indication; routine closure is not recommended/,
      );
      expect(b.text).toMatch(
        /Right-to-left or bidirectional flow.*new RV dysfunction or severe TR.*immediate procedural-team assessment.*new hypoxaemia/,
      );
      expect(b.text).toMatch(/size alone does not establish a universal indication/);
      expect(b.citation?.locator.figure).toBe('27');
    });
  }
  it('A19 Fabry is not excluded by locally normal T1 in a fibrotic segment', () => {
    const b = block('genetic-cardiomyopathies-multimodality', 'fabry');
    expect(b.text).toMatch(/Fibrosis may raise T1 into the normal range \(pseudonormalisation\)/);
    expect(b.text).toMatch(
      /locally normal T1.*basal inferolateral late gadolinium enhancement does not exclude Fabry disease/,
    );
    expect(b.text).toMatch(/mapping and scar distribution.*biochemical and genetic confirmation/);
    expect(b.citation?.locator.table).toBe('8');
  });
  it('A21 retains overlapping M-TEER ranges and strict morphology comparators without assigning one tier', () => {
    const id = 'tee-guidance-of-mitral-teer';
    const rows = block(id, 'anatomic-suitability').values ?? [];
    for (const [parameter, boundary] of [
      ['mitral-valve-area', 3.5],
      ['posterior-leaflet-length', 8],
    ] as const) {
      const adjacent = rows.filter(
        (row) =>
          row.parameter === parameter && row.operator === 'range' && (row.min === boundary || row.max === boundary),
      );
      expect(adjacent).toHaveLength(2);
      expect(adjacent.map((v) => v.grade)).toEqual(['Complex', 'Very complex']);
      for (const v of adjacent) {
        expect(v.caveats?.join(' ')).toContain('overlap at exactly');
        expect(v.caveats?.join(' ')).toMatch(/unique complexity tier/i);
      }
    }
    const gap = block(id, 'morphology-by-mechanism').values?.filter((v) => v.parameter === 'flail-gap');
    expect(gap?.map((v) => [v.operator, v.value])).toEqual([
      ['<', 10],
      ['>', 10],
    ]);
    for (const v of gap ?? []) {
      expect(v.caveats?.join(' ')).toContain('exactly 10 mm fits neither printed band');
    }
  });
  it('records the fresh transposition review and preserves unaffected approvals', () => {
    expect(topic('transposition').status).toBe('published');
    expect(topic('transposition').lastReviewed).toBe('2026-12-27');
    for (const id of [
      'left-ventricular-assist-devices',
      'hcm-sudden-death-risk-markers',
      'tee-guidance-of-mitral-teer',
      'tee-after-transcatheter-interventions',
      'genetic-cardiomyopathies-multimodality',
    ]) {
      expect(topic(id).status).toBe('published');
      expect(topic(id).lastReviewed).toBe('2026-12-23');
    }
  });
});
