import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart } from '../../schema/generated/topic';
import { walkPath } from './decision-path';

interface Block {
  id: string;
  text?: string;
  title?: string;
  criteria?: { text: string }[];
  flowchart?: Flowchart;
}
const blocks = (id: string) =>
  (parse(readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8')) as { blocks: Block[] })
    .blocks;
const block = (id: string, key: string) => {
  const b = blocks(id).find((b) => b.id === key);
  if (!b) throw new Error(id + '#' + key + ' missing');
  return b;
};
const end = (id: string, key: string, answers: number[]) => {
  const graph = block(id, key).flowchart;
  if (!graph) throw new Error(id + '#' + key + ' flowchart missing');
  return walkPath(graph, answers).current.id;
};

describe('December 22 clinical review safeguards (draft, SME approval pending)', () => {
  it('V01 separates the 50% boundary from the formal Class I TEER indication', () => {
    expect(end('secondary-mr-intervention-criteria', 'algorithm', [0, 0, 0, 0, 0])).toBe('teer-class-i');
    expect(end('secondary-mr-intervention-criteria', 'algorithm', [0, 0, 0, 0, 1])).toBe('heart-team-review');
    expect(end('secondary-mr-intervention-criteria', 'algorithm', [0, 1, 0, 2])).toBe('heart-team-review');
  });
  it('V02 does not reach transcatheter therapy in an asymptomatic patient unsuitable for surgery', () => {
    expect(end('tr-intervention-thresholds', 'algorithm', [1, 0, 1, 1, 0, 1, 1])).toBe('heart-team-review');
  });
  it('V03 includes indication after embolism or with LA thrombus independently of enlargement', () => {
    expect(block('mitral-stenosis-intervention-thresholds', 'anticoagulation-la').text).toMatch(
      /systemic embolism.*LA thrombus/,
    );
  });
  it('V04 excludes Eisenmenger physiology from the adult ASD closure pathway', () => {
    expect(block('atrial-septal-defect', 'asd-operability').criteria?.[0]?.text).toMatch(/Eisenmenger.*contraindicat/);
  });
  for (const key of ['nve-algorithm', 'pve-algorithm']) {
    it('V06 can retain possible or incomplete IE after further tests: ' + key, () => {
      expect(end('endocarditis-diagnostic-criteria', key, [1, 2])).toBe('still-possible');
      expect(end('endocarditis-diagnostic-criteria', key, [1, 3])).toBe('assessment-incomplete');
    });
  }
  it('V07 routes discordant stress findings and inadequate flow increase to indeterminate', () => {
    expect(end('low-flow-as-dobutamine-stress', 'lflg-algorithm', [0, 1])).toBe('indeterminate');
    expect(end('low-flow-as-dobutamine-stress', 'lflg-algorithm', [1, 1])).toBe('indeterminate');
  });
  it('V08 incomplete pericarditis risk assessment does not permit outpatient reassurance', () => {
    expect(end('pericarditis-and-myopericarditis', 'pericarditis-algorithm', [2])).toBe('risk-incomplete');
  });
  for (const id of ['primary-mr-severity-grading', 'aortic-regurgitation-severity-grading']) {
    it('V09 acute regurgitation bypasses chronic severity grading: ' + id, () => {
      expect(end(id, 'algorithm', [0])).toBe('acute-assessment');
    });
  }
});

describe('special-population filling-pressure pathways', () => {
  it('V19 counts TRV and PASP as one sign, leaves one ancillary sign uncertain', () => {
    const b = block('diastolic-special-populations', 'af-lap-pathway');
    expect(b.flowchart?.nodes.find((node) => node.id === 'af-signs')?.detail).toContain('(one sign)');
    expect(end('diastolic-special-populations', 'af-lap-pathway', [0, 1, 1])).toBe('indeterminate');
    expect(end('diastolic-special-populations', 'af-lap-pathway', [0, 3])).toBe('indeterminate');
    expect(end('diastolic-special-populations', 'af-lap-pathway', [0, 1, 2])).toBe('elevated');
  });
  it('V20 low E/A with elevated E requires a further LA strain assessment', () => {
    expect(end('diastolic-special-populations', 'ph-lap-pathway', [0, 1, 1])).toBe('elevated');
    expect(end('diastolic-special-populations', 'ph-lap-pathway', [0, 1, 2, 2])).toBe('indeterminate');
  });
  it('V21 both exact E/A boundaries enter the IVRT question', () => {
    expect(end('diastolic-special-populations', 'mac-lap-pathway', [0, 1, 0])).toBe('normal');
    expect(end('diastolic-special-populations', 'mac-lap-pathway', [0, 1, 1])).toBe('elevated');
    expect(end('diastolic-special-populations', 'mac-lap-pathway', [0, 1, 2])).toBe('indeterminate');
  });
});

describe('December 22 source/context additions', () => {
  it('V23 retains paired baseline and final conditions and does not equate deterioration with degeneration', () => {
    expect(block('bioprosthetic-valve-dysfunction', 'serial-aortic').text).toMatch(/≥10 mmHg to ≥20 mmHg AND EOA/);
    expect(block('bioprosthetic-valve-dysfunction', 'serial-mitral').text).toMatch(/OR EOA/);
    expect(block('bioprosthetic-valve-dysfunction', 'serial-mitral').text).toMatch(
      /does not establish structural degeneration/,
    );
  });
  it('V25 does not display 2D PISA EROA thresholds in dedicated TEER grades', () => {
    for (const [id, key] of [
      ['after-mitral-teer', 'residual-mr'],
      ['after-tricuspid-teer', 'residual-tr'],
    ] as const) {
      const parsed = parse(readFileSync(join(import.meta.dirname, '../../content/topics', id + '.yaml'), 'utf8')) as {
        blocks: { id: string; values?: { parameter: string }[] }[];
      };
      expect(parsed.blocks.find((b) => b.id === key)?.values?.some((v) => v.parameter === 'eroa')).toBe(false);
      expect(block(id, 'pisa-not-applicable').text).toContain('Independent volumetric measurements');
    }
  });
  it('V42 keeps size, procedure type and provenance without filling missing SD', () => {
    const data = parse(
      readFileSync(join(import.meta.dirname, '../../content/prosthetics/mitral-sapien-mitral-position.yaml'), 'utf8'),
    ) as { sizes: { size: string; values: { setting?: string; mean?: number; sd?: number; caveats?: string[] }[] }[] };
    const row = data.sizes.find((s) => s.size === '26')?.values.find((v) => v.setting === 'valve-in-MAC');
    expect(row?.mean).toBe(4);
    expect(row?.sd).toBeUndefined();
    expect(row?.caveats?.join(' ')).toContain('Eleid et al.');
  });
});
