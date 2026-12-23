import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { Flowchart, TopicNode } from '../../schema/generated/topic';
import { choose, everyPath, walkPath } from './decision-path';
import { checkFlowchart } from './flowchart';

const cases = [
  ['aortic-stenosis-discordant-grading', 'algorithm'],
  ['aortic-stenosis-severity-grading', 'esc-integrative-algorithm'],
  ['classical-low-flow-low-gradient-as', 'algorithm'],
  ['paradoxical-low-flow-low-gradient-as', 'algorithm'],
] as const;
const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;

function graph(slug: string, blockId: string): Flowchart {
  const block = topic(slug).blocks?.find(({ id }) => id === blockId);
  if (block?.type !== 'algorithm-reference' || block.flowchart === undefined) throw new Error('Missing algorithm');
  return block.flowchart;
}

function route(flow: Flowchart, labels: readonly string[]) {
  let answers: number[] = [];
  for (const label of labels) {
    const current = walkPath(flow, answers).current;
    if (current.kind !== 'decision') throw new Error('Expected decision at ' + current.id);
    const branch = current.branches.findIndex((entry) => entry.label === label);
    if (branch < 0) throw new Error(`Missing choice ${label} at ${current.id}`);
    answers = choose(flow, answers, current.id, branch);
  }
  return walkPath(flow, answers);
}

const rest = ['Vmax <4 m/s and mean PG <40 mmHg', 'Yes', 'Yes'];
const reduced = [...rest, 'Yes, SVi ≤35 mL/m²', 'No, LVEF <50%'];
const dseSevere = 'Adequate DSE supports severe AS (stress AVA ≤1 cm²; compatible flow and gradient)';
const dsePseudo = 'Adequate DSE supports pseudo-severe AS (stress AVA >1 cm²; compatible gradient)';
const ctHigh = 'High: >1200 AU (female) or >2000 AU (male)';
const ctLow = 'Low: <800 AU (female) or <1600 AU (male)';
const ctHighCompatible = ctHigh + '; no other opposing findings';
const ctLowCompatible = ctLow + '; no other opposing findings';
const missing = 'Unavailable or not performed; no other opposing findings';
const limited = 'Technically limited or non-diagnostic; no other opposing findings';
const intermediate = 'Between or at the stated limits; no other opposing findings';
const normal = [...rest, 'No, SVi >35 mL/m²'];

describe.each(cases)('Independent validation V02/V05 (%s)', (slug, block) => {
  const flow = graph(slug, block);
  it('keeps every copy equivalent and the altered topic reviewed', () => {
    expect(flow).toEqual(graph(...cases[0]));
    expect(checkFlowchart(flow)).toEqual([]);
    expect(topic(slug).status).toBe('published');
    expect(topic(slug).lastReviewed).toBe('2026-12-23');
  });

  it('routes DSE AVA 1.15, gradient 31, SV +30%, male CT 2400 to discordance; reverse conflict also stops', () => {
    const first = route(flow, [...reduced, dsePseudo, ctHigh]);
    const second = route(flow, [...reduced, dseSevere, ctLow]);
    for (const result of [first, second]) {
      expect(result.current).toMatchObject({ id: 'dse-ct-discordance', stop: true });
      expect(result.current.detail).toContain('Do not assign a grade');
      expect(result.current.detail).toContain('ejection time');
      expect(result.current.detail).toContain('amyloidosis');
    }
    const conflicts = everyPath(flow).filter(({ end }) => end === 'dse-ct-discordance');
    expect(conflicts.length).toBeGreaterThan(1);
    expect(conflicts.every(({ answers }) => walkPath(flow, answers).current.kind === 'outcome')).toBe(true);
  });

  it('has a supported route for concordant stress/CT or one adequate study; missing and limited are not negative', () => {
    expect(route(flow, [...reduced, dseSevere, ctHighCompatible]).current.id).toBe('severe-supported');
    expect(route(flow, [...reduced, dsePseudo, ctLowCompatible]).current.id).toBe('pseudo-severe');
    for (const ct of [missing, limited, intermediate]) {
      expect(route(flow, [...reduced, dseSevere, ct]).current.id).toBe('severe-dse-only');
      expect(route(flow, [...reduced, dsePseudo, ct]).current.id).toBe('pseudo-severe');
    }
    for (const dse of ['Non-diagnostic or technically limited DSE', 'DSE unavailable or not performed']) {
      const prefix = [...reduced, dse];
      expect(route(flow, [...prefix, ctHigh, 'No unexplained competing findings']).current.id).toBe('severe-supported');
      expect(route(flow, [...prefix, ctLow]).current.id).toBe('integrated');
      expect(route(flow, [...prefix, 'Unavailable or not performed']).current.id).toBe('integrated');
    }
  });

  it('requires preserved EF and compatible supplemental evidence before the normal-flow result', () => {
    for (const ef of ['No, LVEF <50%', 'LVEF uncertain or unavailable']) {
      expect(route(flow, [...normal, ef]).current.id).toBe('normal-flow-unresolved');
    }
    const preserved = [...normal, 'Yes, LVEF ≥50%'];
    expect(route(flow, [...preserved, 'Yes — no unexplained opposing evidence']).current.id).toBe(
      'normal-flow-low-gradient',
    );
    expect(route(flow, [...preserved, 'Opposing evidence or uncertainty remains']).current.id).toBe('integrated');
    const flowQuestion = route(flow, rest).current;
    expect(flowQuestion.detail).toContain('exactly 35 mL/m²');
    expect(flowQuestion.detail).toContain('EACVI/ASE 2017 instead uses SVi <35 mL/m²');
    expect(route(flow, [...rest, 'Yes, SVi ≤35 mL/m²']).current.id).toBe('lvef');
    expect(route(flow, [...rest, 'SVi uncertain or unavailable']).current.id).toBe('measurement-unresolved');
  });

  it('does not silently dismiss a conflicting stress study in preserved EF', () => {
    const preserved = [...rest, 'Yes, SVi ≤35 mL/m²', 'Yes, LVEF ≥50%'];
    expect(route(flow, [...preserved, ctHigh, 'Opposing findings or uncertainty']).current.id).toBe(
      'dse-ct-discordance',
    );
    expect(route(flow, [...preserved, ctHigh, 'No unexplained competing findings']).current.id).toBe(
      'severe-supported',
    );
  });

  it('clears stale CT and severity findings when DSE is revised', () => {
    const completed = route(flow, [...reduced, dseSevere, ctHighCompatible]);
    const revised = walkPath(flow, choose(flow, completed.answers, 'dse-result', 1));
    expect(revised.complete).toBe(false);
    expect(revised.current.id).toBe('ct-after-pseudo-dse');
    expect(revised.steps.map(({ node }) => node.id)).not.toContain('severe-supported');
  });
});

describe('Independent validation V02 — standalone DSE', () => {
  const flow = graph('low-flow-as-dobutamine-stress', 'lflg-algorithm');
  const reserve = '≥20%: LV flow reserve';
  it('preserves direct Figure 17 DSE interpretation while checking opposing available CT', () => {
    expect(checkFlowchart(flow)).toEqual([]);
    const pseudo = [reserve, 'MPG <40 mmHg and AVA >1.0 cm²'];
    const severe = [reserve, 'MPG ≥40 mmHg and AVA ≤1.0 cm²'];
    expect(route(flow, [...pseudo, 'High CT score: >1200 AU (female) or >2000 AU (male)']).current.id).toBe(
      'ct-dse-discordance',
    );
    expect(route(flow, [...severe, 'Low CT score: <800 AU (female) or <1600 AU (male)']).current.id).toBe(
      'ct-dse-discordance',
    );
    const missingCT = 'CT unavailable or not performed; no other opposing findings';
    expect(route(flow, [...pseudo, missingCT]).current.id).toBe('pseudo-severe');
    expect(route(flow, [...severe, missingCT]).current.id).toBe('true-severe');
    expect(route(flow, ['Other discordant or incomplete results']).current.id).toBe('indeterminate');
  });
});

describe('Independent validation V15/V30 — non-algorithm reference cautions', () => {
  it('documents PAU recognition, differential diagnosis and urgent cross-sectional imaging despite a negative TTE', () => {
    const pau = topic('acute-aortic-syndromes').blocks?.find(({ id }) => id === 'pau');
    if (pau?.type !== 'criteria-checklist') throw new Error('Missing PAU criteria');
    expect(pau.criteria.map(({ text }) => text).join(' ')).toContain('internal elastic lamina');
    expect(pau.criteria.map(({ text }) => text).join(' ')).toContain('ulcer-like projection');
    const imaging = topic('acute-aortic-syndromes').blocks?.find(({ id }) => id === 'pau-urgent-imaging');
    if (imaging?.type !== 'note') throw new Error('Missing PAU imaging note');
    expect(imaging.text).toContain('negative or limited TTE does not exclude PAU');
    expect(imaging.text).toContain('CTA is the first-line');
    expect(imaging.text).toContain('miss small ulcers');
    expect(imaging.citation?.locator.table).toBe('13–14');
  });

  it('distinguishes symptom provocation from resting AR severity quantification', () => {
    const caution = topic('aortic-regurgitation-severity-grading').blocks?.find(
      ({ id }) => id === 'ar-stress-limitations',
    );
    if (caution?.type !== 'note') throw new Error('Missing stress AR caution');
    expect(caution.text).toContain('neither exercise nor dobutamine stress echo should be used to regrade');
    expect(caution.text).toContain('shortens diastole');
    expect(caution.text).toContain('smaller stress colour jet alone is not evidence');
    expect(caution.text).toContain('CMR');
    expect(caution.citation?.source).toBe('eacvi-ase-2017-stress-echo-non-ischaemic');
  });
});
