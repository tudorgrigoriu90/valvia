import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Block {
  id: string;
  text?: string;
  title?: string;
  ageApplicability?: string;
  citation?: { source: string; locator: { section?: string; table?: string; figure?: string } };
  values?: { parameter: string; operator: string; value: number; caveats?: string[] }[];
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

describe('Independent clinical validation findings 14, 18, 19, 26', () => {
  const genetic = 'genetic-cardiomyopathies-multimodality';
  const stress = 'stress-echo-in-cardiomyopathies-and-heart-failure';
  const onc = 'ctrcd-definitions';

  it('V14 requires confirmed myocardial uptake, all three monoclonal tests and separate TTR genotype', () => {
    const attr = block(genetic, 'attrv');
    expect(attr.text).toContain('grade 2–3 myocardial bone-tracer uptake');
    expect(attr.text).toContain('confirmed by SPECT');
    expect(attr.text).toContain(
      'serum free light chain assay, serum protein electrophoresis with immunofixation and urine protein electrophoresis with immunofixation',
    );
    expect(attr.text).toContain('grade 1 uptake or a monoclonal abnormality does not satisfy this pathway');
    expect(attr.text).toContain('Recent myocardial infarction can confound uptake');
    expect(attr.text).toContain('non-diagnostic scintigraphy still warrants evaluation');
    expect(attr.text).toContain('separate TTR genetic testing is required');
    expect(attr.citation?.locator.figure).toBe('22');
    const examples = block(genetic, 'attrv-examples').text;
    expect(examples).toContain('grade 2 uptake without SPECT does not establish ATTR');
    expect(examples).toContain('with a monoclonal band requires assessment for AL');
    expect(examples).toContain('cannot yet be labelled hereditary ATTR when genotype is unknown');
  });

  it('V18 retains strict 2017 >50 but separates 2023 ≥30 and ≥50 and does not upgrade the risk score', () => {
    const row = block(stress, 'cut-offs').values?.find((v) => v.parameter === 'lvot-peak-gradient');
    expect([row?.operator, row?.value]).toEqual(['>', 50]);
    expect(row?.caveats?.join(' ')).toContain('not the definition of LVOTO in HCM');
    const thresholds = block(stress, 'hcm-gradient-context').text;
    expect(thresholds).toContain('≥30 mmHg defines obstruction');
    expect(thresholds).toContain('≥50 mmHg at rest or with physiological provocation');
    expect(thresholds).toContain('29 is below');
    expect(thresholds).toContain('30 and 49 meet the definition');
    expect(thresholds).toContain('50 meets the ESC threshold');
    expect(thresholds).toContain('51 exceeds both');
    expect(thresholds).toContain('No gradient by itself mandates septal reduction');
    expect(thresholds).toContain('Dobutamine is not advised');
    expect(thresholds).toContain('HCM Risk-SCD or HCM Risk-Kids');
  });

  it('V19 preserves family-context criteria, rejects VUS as positive and keeps adult/child criteria separate', () => {
    const hcm = block(genetic, 'hcm').text;
    expect(hcm).toContain('pathogenic or likely pathogenic variant');
    expect(hcm).toContain('A variant of uncertain significance (VUS) is not a diagnostic upgrade');
    expect(hcm).toContain('14 mm with hypertension, no affected relative and only a VUS remains unresolved');
    expect(hcm).toContain(
      '13 mm of otherwise unexplained thickening in an appropriate adult first-degree relative meets the family thickness criterion',
    );
    expect(hcm).toContain('not criteria for children');
    const dedicated = block('hcm-diagnostic-wall-thickness', 'esc-criteria').text;
    expect(dedicated).toContain('a variant of uncertain significance (VUS) cannot establish a genetic diagnosis');
    expect(dedicated).toContain('not adult mm limits');
  });

  it('V26 includes separate current adult asymptomatic and symptomatic classifications and biomarker definitions', () => {
    const asymptom = block(onc, 'esc-ctrcd-asymptomatic');
    expect(asymptom.text).toContain('Severe: newly decreased LVEF <40%');
    expect(asymptom.text).toContain('LVEF falls by ≥10 percentage points into the 40–49% band');
    expect(asymptom.text).toContain(
      'decreases by <10 percentage points into that band with a new relative GLS deterioration >15% or a new cardiac biomarker rise',
    );
    expect(asymptom.text).toContain(
      'Mild: LVEF ≥50%, with a new relative GLS deterioration >15% or a new cardiac biomarker rise',
    );
    const symptoms = block(onc, 'esc-ctrcd-symptomatic');
    expect(symptoms.text).toContain('Mild: mild heart failure symptoms without escalation');
    expect(symptoms.text).toContain('Moderate: outpatient escalation');
    expect(symptoms.text).toContain('Severe: hospital admission');
    expect(symptoms.text).toContain('Very severe: need for inotropic or mechanical circulatory support');
    expect(symptoms.text).toContain('not EF alone');
    const biomarker = block(onc, 'esc-ctrcd-biomarkers');
    expect(biomarker.text).toContain('99th percentile, BNP ≥35 pg/mL, NT-proBNP ≥125 pg/mL');
    expect(biomarker.text).toContain('analytical and biological variation');
    for (const b of [asymptom, symptoms, biomarker, block(onc, 'esc-ctrcd-boundaries')]) {
      expect(b.ageApplicability).toBe('adult');
      expect(b.citation?.source).toBe('esc-2022-cardio-oncology');
      expect(b.citation?.locator.table).toBe('3');
    }
    const examples = block(onc, 'esc-ctrcd-boundaries').text;
    expect(examples).toContain('LVEF 58% to 48% is exactly 10 percentage points and meets ESC 2022 moderate CTRCD');
    expect(examples).toContain('GLS −20% to −17.4% is a 13% relative deterioration');
    expect(examples).toContain('GLS −20% to −16.8%, the 16% relative deterioration meets that ESC mild criterion');
    expect(examples).toContain('Exactly 15% relative deterioration alone does not meet');
    expect(block(onc, 'strain-surveillance').values?.[0]?.operator).toBe('>');
    expect(block(onc, 'strain-surveillance').values?.[0]?.value).toBe(12);
    expect(block(onc, 'ctrcd-2014').values?.[0]?.operator).toBe('>');
    expect(block(onc, 'ctrcd-2014').values?.[0]?.value).toBe(10);
  });

  it('does not imply clinical sign-off for modified topics', () => {
    for (const id of [genetic, stress, onc, 'hcm-diagnostic-wall-thickness']) {
      expect(topic(id).status).toBe('published');
      expect(topic(id).lastReviewed).toBe('2026-12-23');
    }
  });
});
