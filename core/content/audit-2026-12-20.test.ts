import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

// Pre-launch audit 2026-12-20 (docs/safety/audit-2026-12-20-disposition.md): boundary and scope flags must sit
// where the reader acts, without changing a source value.

interface Block {
  id: string;
  title?: string;
  text?: string;
  notes?: string[];
  values?: { grade?: string; parameter: string; caveats?: string[] }[];
  flowchart?: { nodes: { id: string; detail?: string }[]; notes?: string[] };
}
const topic = (id: string): { title: string; blocks: Block[] } =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${id}.yaml`), 'utf8')) as {
    title: string;
    blocks: Block[];
  };
const block = (topicId: string, blockId: string): Block => {
  const found = topic(topicId).blocks.find((entry) => entry.id === blockId);
  if (found === undefined) throw new Error(`${topicId}#${blockId} missing`);
  return found;
};

describe('audit 07: H2FPEF total of 2', () => {
  it('flags that a total of 2 falls in two printed bands, next to the score', () => {
    const blocks = topic('hfpef-diagnosis').blocks.map((entry) => entry.id);
    expect(blocks.indexOf('h2fpef-boundary')).toBe(blocks.indexOf('h2fpef') + 1);
    expect(block('hfpef-diagnosis', 'h2fpef-boundary').text).toMatch(/total of 2 falls in both/);
  });
});

describe('audit 11: TR EROA at exactly 0.40 cm²', () => {
  it('puts the table/algorithm difference beside the severe EROA row and the quantitation question', () => {
    const severe = block('tr-severity-grading', 'quantitative-grading').values?.find(
      (value) => value.parameter === 'eroa' && value.grade === 'Severe',
    );
    expect(severe?.caveats?.join(' ')).toMatch(/Figure 31.*>0\.4 cm²/);
    const algorithm = topic('tr-severity-grading').blocks.find((entry) => entry.flowchart !== undefined);
    const quantitate = algorithm?.flowchart?.nodes.find((node) => node.id === 'quantitate');
    expect(quantitate?.detail).toMatch(/exactly 0\.40 cm²/);
    expect(algorithm?.flowchart?.notes?.join(' ')).not.toMatch(/Table 12/);
  });
});

describe('audit 13: diastolic Figure 2 and Figure 3 are different questions', () => {
  it('names the figure and question in each heading', () => {
    for (const id of ['reduced-relaxation', 'lap-markers', 'diagnosis']) {
      expect(block('diastolic-dysfunction-grading', id).title).toMatch(/^Figure 2/);
    }
    expect(block('diastolic-dysfunction-grading', 'lap-algorithm').title).toMatch(/Figure 3.*separate question/);
  });
});

describe('audit 15: cardio-oncology scope', () => {
  it('labels the strain signal as surveillance, relative change, and discloses what is not covered', () => {
    expect(block('ctrcd-definitions', 'strain-surveillance').title).toMatch(/not a CTRCD diagnosis/);
    expect(block('ctrcd-definitions', 'strain-surveillance').values?.[0]?.caveats?.join(' ')).toMatch(
      /not percentage points/,
    );
    expect(block('ctrcd-definitions', 'coverage').text).toMatch(/ESC 2022.*Table 3/);
    expect(topic('baseline-and-surveillance-echo-parameters').title).toMatch(/LA volume/);
  });
});
