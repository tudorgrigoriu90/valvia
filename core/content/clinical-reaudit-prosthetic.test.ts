import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';
import { choose, walkPath, explorePaths } from './decision-path';
import { checkFlowchart } from './flowchart';
const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;
const note = (slug: string, id: string) => {
  const b = topic(slug).blocks?.find((x) => x.id === id);
  if (b?.type !== 'note') throw new Error('Missing source note');
  return b;
};
const graph = (slug: string, id: string) => {
  const b = topic(slug).blocks?.find((x) => x.id === id);
  if (b?.type !== 'algorithm-reference' || b.flowchart === undefined) throw new Error('Missing figure');
  return b.flowchart;
};
describe('B12 prosthetic surveillance and urgent evaluation', () => {
  it('distinguishes biological follow-up from the urgent thrombosis assessment for all valves', () => {
    const schedule = note('bioprosthetic-valve-dysfunction', 'routine-follow-up');
    expect(schedule.text).toContain('within 3 months');
    expect(schedule.text).toContain('at 1 year and annually thereafter');
    expect(schedule.text).toContain('at year 2 therefore warrants annual TTE');
    expect(schedule.text).toContain('not a blanket schedule for all mechanical valves');
    expect(schedule.citation?.locator).toMatchObject({ section: '14.2' });
    const urgent = note('bioprosthetic-valve-dysfunction', 'thrombosis-red-flags');
    expect(urgent.text).toContain('an embolic event with only a small gradient change still requires investigation');
    expect(urgent.text).toContain('even if gradients have normalised');
    for (const valve of ['aortic', 'mitral']) {
      const page = `prosthetic-${valve}-valve-obstruction-grading`;
      expect(topic(page).seeAlso).toContain('bioprosthetic-valve-dysfunction');
      const text = note(page, 'urgent-thrombosis-assessment').text;
      expect(text).toContain('even if the absolute gradient or change is small');
      expect(text).toContain('TOE and/or cardiac CT');
      expect(text).toContain('Cinefluoroscopy');
    }
  });
  it('pins mitral deterioration to EHJ Table 12, preserving severe versus moderate and independent routes', () => {
    const source = parse(
      readFileSync(join(import.meta.dirname, '../../content/sources/esc-eacts-2025-vhd.yaml'), 'utf8'),
    ) as { doi: string };
    expect(source.doi).toBe('10.1093/eurheartj/ehaf194');
    const b = note('bioprosthetic-valve-dysfunction', 'serial-mitral');
    expect(b.title).toContain('EHJ Table 12');
    expect(b.citation).toMatchObject({ source: 'esc-eacts-2025-vhd', locator: { table: '12', page: '4697' } });
    expect(b.text).toContain(
      'Moderate: DVI increase ≥0.4 or ≥20% to ≥2.2, OR EOA decrease ≥0.5 cm² or ≥25% to <1.5 cm²',
    );
    expect(b.text).toContain('Severe: DVI increase ≥0.8 or ≥40% to ≥2.7, OR EOA decrease ≥1.0 cm² or ≥50% to <1.0 cm²');
    expect(b.text).toContain('≥2 grades to at least moderate-to-severe');
    expect(b.text).toContain('do not make usual gradient increments an additional mandatory condition');
    // Synthetic comparable studies, stable EOA and no new MR; arithmetic asserts source boundaries, not patient calculation.
    const base = 1.8;
    expect(2.3 - base).toBeCloseTo(0.5);
    expect((2.3 - base) / base).toBeGreaterThanOrEqual(0.2);
    expect(2.3).toBeLessThan(2.7);
    expect(2.7 - base).toBeCloseTo(0.9);
    expect((2.7 - base) / base).toBeGreaterThanOrEqual(0.4);
    expect(2.7).toBeGreaterThanOrEqual(2.7);
  });
});
describe('B13 TAVI sampling and mechanical pressure recovery', () => {
  const slug = 'prosthetic-aortic-valve-obstruction-grading';
  const chart = graph(slug, 'algorithm');
  it('requires matched PW and diameter before either contour decision, with safe backtracking', () => {
    expect(checkFlowchart(chart)).toEqual([]);
    expect(walkPath(chart, []).current.id).toBe('acquisition');
    expect(walkPath(chart, [0]).current.id).toBe('contour');
    expect(walkPath(chart, [1]).current.id).toBe('acquisition-limited');
    expect(walkPath(chart, [2]).current.id).toBe('acquisition-limited');
    expect(walkPath(chart, [0, 1, 1]).current.id).toBe('stenosis');
    expect(walkPath(chart, choose(chart, [0, 1, 1], 'acquisition', 1)).current.id).toBe('acquisition-limited');
    expect(
      explorePaths(chart).paths.every(({ answers, end }) => end === 'acquisition-limited' || answers[0] === 0),
    ).toBe(true);
    const sampling = note(slug, 'tavi-sampling-pair');
    expect(sampling.text).toContain('outer-to-outer diameter');
    expect(sampling.text).toContain('inner-to-inner stent diameter');
    expect(sampling.text).toContain('requires remeasurement before EOA/DVI interpretation');
    expect(sampling.citation?.locator.figure).toBe('4');
    expect(note(slug, 'small-bileaflet-pressure-recovery').text).toContain(
      'Do not diagnose obstruction from isolated high velocity',
    );
  });
});
describe.each(['aortic', 'mitral'])('B14 prosthetic %s jet origin', (valve) => {
  const slug = `prosthetic-${valve}-valve-regurgitation-grading`;
  const chart = graph(slug, 'integration-algorithm');
  it('separates normal model-specific jets and PVL with haemolysis from grading', () => {
    expect(topic(slug).status).toBe('published');
    expect(checkFlowchart(chart)).toEqual([]);
    expect(walkPath(chart, [3]).current).toMatchObject({ id: 'physiological-jets', stop: true });
    expect(walkPath(chart, [4]).current).toMatchObject({ id: 'pvl-evaluation', stop: true });
    expect(walkPath(chart, [4]).current.detail).toContain('systematic TOE even when TTE is inconclusive');
    expect(walkPath(chart, [0, 0, 0]).current.id).toBe('mild');
    expect(walkPath(chart, choose(chart, [0, 0, 0], 'reliability', 4)).current.id).toBe('pvl-evaluation');
    expect(note(slug, 'jet-origin').text).toContain(
      'Jet number or length alone cannot establish pathological regurgitation',
    );
    expect(note(slug, 'pvl-haemolysis').text).toContain('haptoglobin');
    expect(note(slug, 'pvl-haemolysis').text).toContain('do not select a procedure from colour grade alone');
  });
});
