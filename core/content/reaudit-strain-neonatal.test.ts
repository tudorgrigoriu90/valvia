import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Value {
  parameter: string;
  operator: string;
  value?: number;
  min?: number;
  max?: number;
  grade?: string;
  unit: string;
  caveats?: string[];
}
interface Block {
  id: string;
  text?: string;
  values?: Value[];
  citation?: { source: string; locator: { figure?: string; table?: string; page?: string } };
}
interface Topic {
  status: string;
  lastReviewed?: string;
  blocks: Block[];
}
const topic = (id: string) =>
  parse(readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8')) as Topic;
function block(id: string, key: string): Block {
  const b = topic(id).blocks.find((b) => b.id === key);
  if (!b) throw new Error(id + '#' + key + ' missing');
  return b;
}

describe('Clinical re-audit B10, B17 and B18 source reliability and boundary safeguards', () => {
  it('B10 displays the conservative tracking prerequisite in all three affected anchors and resets review status', () => {
    for (const [id, key, note] of [
      ['myocardial-deformation', 'lv-gls', 'lv-strain-quality'],
      ['restrictive-cardiomyopathy-and-amyloidosis', 'apical-sparing', 'apical-pattern-quality'],
      ['ctrcd-definitions', 'strain-surveillance', 'serial-strain-quality'],
    ] as const) {
      expect(topic(id).status).toBe('published');
      expect(topic(id).lastReviewed).toBe('2026-12-23');
      for (const v of block(id, key).values ?? []) {
        expect(v.caveats?.join(' ')).toMatch(/more than three.*uninterpretable/i);
      }
      const quality = block(id, note);
      expect(quality.text).toMatch(/more than three|four or more/i);
      expect(quality.text).toMatch(/three failed segments|three segments fail/i);
      expect(quality.text).toMatch(/automatic(ally)? (accept|reject|invalid)/i);
      expect(quality.text).toMatch(/foreshorten/i);
      expect(quality.citation?.source).toBe('ase-2025-strain');
      expect(quality.citation?.locator).toMatchObject({ table: '2', page: '990' });
    }
    expect(block('myocardial-deformation', 'lv-strain-quality').text).toContain('for example four');
    expect(block('myocardial-deformation', 'lv-strain-quality').text).toContain('do not report a numeric LVGLS');
    expect(block('myocardial-deformation', 'lv-strain-quality').text).toContain('interpret serial percentage change');
    expect(block('restrictive-cardiomyopathy-and-amyloidosis', 'apical-pattern-quality').text).toContain(
      'distort the relative apical-sparing ratio',
    );
    expect(block('ctrcd-definitions', 'serial-strain-quality').text).toContain(
      'do not calculate or apply a relative-change criterion',
    );
    const legacy = block('ctrcd-definitions', 'ctrcd-2014').values?.filter(
      (v) => v.parameter === 'gls-relative-decline',
    );
    for (const v of legacy ?? []) expect(v.caveats?.join(' ')).toContain('more than three');
  });

  it('B17 keeps the corrected inclusive reciprocal limits and withholds unreliable timing interpretation', () => {
    const values = block('neonatal-targeted-echocardiography', 'normal-values').values ?? [];
    const paat = values.find((v) => v.parameter === 'paat-to-rvet-ratio');
    const rvet = values.find((v) => v.parameter === 'rvet-to-paat-ratio');
    expect(paat).toMatchObject({ operator: '>=', value: 0.25, unit: '1' });
    expect(rvet).toMatchObject({ operator: '<=', value: 4, unit: '1' });
    expect(50 / 200).toBe(paat?.value);
    expect(200 / 50).toBe(rvet?.value);
    for (const row of [paat, rvet]) {
      const caveats = row?.caveats?.join(' ');
      expect(caveats).toContain('Dimensionless Doppler surrogate');
      expect(caveats).toContain('not invasively measured indexed PVR');
      expect(caveats).toContain('withhold both ratio interpretations');
      expect(caveats).toContain('JASE 2024;37(7):722');
    }
    const note = block('neonatal-targeted-echocardiography', 'neonatal-paat-rvet-method');
    expect(note.text).toMatch(/tips of the open pulmonary valve leaflets/);
    expect(note.text).toMatch(/rounded peak use its earliest aspect/);
    expect(note.text).toMatch(/PDA.*obscure.*end of systolic flow/);
    expect(note.text).toMatch(/PAAT 50 ms and RVET 200 ms give PAAT\/RVET = 0.25 and RVET\/PAAT = 4.0/);
    expect(note.citation?.locator).toMatchObject({ table: '3', figure: '17', page: '180, 191' });
  });

  it('B18 preserves the source bands with decimal gaps, and advises clinical confirmation rather than rounding', () => {
    const rows = block('ctrcd-definitions', 'children-lv-function').values ?? [];
    const ef = rows.filter((v) => v.parameter === 'lvef');
    const gls = rows.filter((v) => v.parameter === 'lv-gls');
    expect(ef.map((v) => [v.operator, v.value, v.min, v.max])).toEqual([
      ['>=', 55, undefined, undefined],
      ['range', undefined, 50, 54],
      ['<', 50, undefined, undefined],
    ]);
    expect(gls.map((v) => [v.operator, v.value, v.min, v.max])).toEqual([
      ['<=', -18, undefined, undefined],
      ['range', undefined, -17, -16],
      ['>', -16, undefined, undefined],
    ]);
    expect(ef[0]?.caveats?.join(' ')).toContain('54.5%');
    expect(ef[1]?.caveats?.join(' ')).toContain('54.5%');
    expect(gls[0]?.caveats?.join(' ')).toContain('−17.5%');
    expect(gls[1]?.caveats?.join(' ')).toContain('−17.5%');
    const note = block('ctrcd-definitions', 'paediatric-lv-precision');
    expect(note.text).toContain('EF 54.5% and GLS −17.5% cannot be assigned a unique grade');
    expect(note.text).toContain('avoid rounding into a grade');
    expect(note.text).toContain('replacing paediatric values with adult limits');
    expect(note.text).toContain('repeat echocardiography');
    expect(note.text).toMatch(/multidisciplinary cardio-oncology team.*before considering changes to cancer treatment/);
    expect(note.citation?.source).toBe('ase-2023-paediatric-cancer-surveillance');
  });
});
