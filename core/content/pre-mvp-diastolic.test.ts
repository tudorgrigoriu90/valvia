import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from './loader';

const { bundle } = loadContent(resolve(import.meta.dirname, '../..'));
const topic = (id: string) => {
  const found = bundle.topics.get(id);
  if (found === undefined) throw new Error('Missing topic: ' + id);
  return found;
};
const block = (topicId: string, id: string) => {
  const found = topic(topicId).blocks?.find((item) => item.id === id);
  if (found === undefined) throw new Error('Missing block: ' + id);
  return found;
};

describe('Pre-MVP audit: diastolic source conventions and special populations', () => {
  it('A13 explicitly documents AV fusion, LBBB and pacing with no validated universal substitution', () => {
    const note = block('diastolic-special-populations', 'conduction-and-pacing');
    if (note.type !== 'note') throw new Error('Missing conduction note');
    expect(note.text).toMatch(/fusion.*LBBB.*lateral E\/e′ may help, but is not a universally validated/s);
    expect(note.text).toContain('without forcing a conventional diastolic grade');
    expect(note.citation?.locator.page).toBe('560–561');
  });
  it('A21 keeps both age 60 strata and attaches the overlap caveat to the rows', () => {
    const table = block('diastolic-parameters', 'normal-ranges-by-age');
    if (table.type !== 'normal-range-table') throw new Error('Missing reference table');
    const average = table.values.filter((row) => row.parameter === 'e-prime-average');
    expect(average.map((row) => row.min)).toEqual([8.7, 6.7, 4.7]);
    expect(average.slice(1).map((row) => row.population.ageBand?.label)).toEqual(['40–60 years', '60–80 years']);
    for (const row of table.values.filter((v) => v.population.ageBand?.label !== '20–39 years')) {
      expect(row.caveats?.join(' ')).toContain('Age 60 overlaps');
    }
    const note = block('diastolic-parameters', 'derivation');
    if (note.type !== 'note') throw new Error('Missing derivation note');
    expect(note.text).toMatch(
      /population reference intervals, not diagnostic cut-offs.*Neither age stratum takes precedence/s,
    );
    expect(topic('diastolic-parameters').status).toBe('published');
  });
  it('Figure 2 artwork uses inclusive thresholds and preserves the strictly worded prose distinction', () => {
    const rows = block('diastolic-dysfunction-grading', 'reduced-relaxation');
    if (rows.type !== 'threshold-list') throw new Error('Missing Figure 2 criteria');
    expect(rows.values.map((row) => [row.operator, row.value])).toEqual([
      ['<=', 6],
      ['<=', 7],
      ['<=', 6.5],
    ]);
    for (const row of rows.values)
      expect(row.caveats?.join(' ')).toContain('At exact equality, the figure and prose differ');
    const note = block('diastolic-dysfunction-grading', 'figure2-supportive-context');
    if (note.type !== 'note') throw new Error('Missing supportive context');
    expect(note.text).toMatch(/athletic adaptation.*supportive context.*strict septal <6/s);
  });
});
