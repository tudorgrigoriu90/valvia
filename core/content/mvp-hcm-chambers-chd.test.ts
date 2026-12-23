import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import type { TopicNode } from '../../schema/generated/topic';

const topic = (slug: string): TopicNode =>
  parse(readFileSync(join(import.meta.dirname, `../../content/topics/${slug}.yaml`), 'utf8')) as TopicNode;
function block(slug: string, key: string) {
  const b = topic(slug).blocks?.find(({ id }) => id === key);
  if (!b) throw new Error(`${slug}#${key} missing`);
  return b;
}
function note(slug: string, key: string) {
  const b = block(slug, key);
  if (b.type !== 'note') throw new Error(`${slug}#${key} not a note`);
  return b;
}

describe('MVP clinical audit C08, C11, C13 and C14', () => {
  it('C08 uses adult or paediatric SCD model according to age and eligibility, never exercise gradients', () => {
    for (const slug of ['hcm-sudden-death-risk-markers', 'paediatric-cardiomyopathies']) {
      const n = note(slug, 'scd-model-eligibility');
      expect(n.text).toMatch(/15-year-old requires paediatric risk assessment/);
      expect(n.text).toMatch(/16-year-old uses HCM Risk-SCD/);
      expect(n.text).toMatch(/only within the model's validated population/);
      expect(n.text).toMatch(/Do not apply either model to elite athletes.*Fabry disease.*Noonan syndrome/);
      expect(n.text).toContain('do not enter a gradient obtained only during exercise');
      expect(n.text).toContain('both before and after the operation');
      expect(n.citation?.locator).toMatchObject({ section: '7.1.5.6', page: '3560' });
    }
    const obstruction = note('hcm-lvot-obstruction', 'scd-gradient-limitation');
    expect(obstruction.text).toContain('Exercise testing remains useful');
    expect(obstruction.text).toContain('must not be entered into HCM Risk-SCD or HCM Risk-Kids');
  });
  it('C11 demotes clinically amended pages, preserving LV technique and contrast before serial comparison', () => {
    for (const slug of ['lv-dimensions-and-volumes', 'lv-global-systolic-function', 'right-atrium']) {
      expect(topic(slug).status).toBe('published');
      expect(topic(slug).lastReviewed).toBe('2026-12-23');
    }
    expect(topic('rv-dimensions').status).toBe('published');
    for (const slug of ['lv-dimensions-and-volumes', 'lv-global-systolic-function']) {
      const n = note(slug, 'lv-acquisition-context');
      expect(n.text).toContain('non-foreshortened apical four- and two-chamber acquisitions');
      expect(n.text).toContain('adult 2D reference datasets were unenhanced');
      expect(n.text).toMatch(
        /foreshortened unenhanced LV images to enhanced, complete views can cause an apparent volume increase/,
      );
      expect(n.text).toContain('establish comparability');
      expect(topic(slug).seeAlso).toContain('contrast-echocardiography');
    }
  });
  it('C11 keeps different RA methods and phases, with a value of 31 in different grades', () => {
    const n = note('right-atrium', 'ra-acquisition-context');
    expect(n.text).toContain('caval openings or appendage');
    expect(n.text).toContain('ventricular end-systole');
    expect(n.text).toContain('mildly enlarged by the disk method but normal by the area-length method');
    const table = block('right-atrium', 'ra-size-grading');
    if (table.type !== 'grading-table') throw new Error('RA grade table missing');
    const disks = table.values.find((v) => v.parameter === 'ra-volume-index-disks' && v.grade === 'Mild');
    const area = table.values.find((v) => v.parameter === 'ra-volume-index-area-length' && v.grade === 'Normal');
    expect(disks).toMatchObject({ operator: 'range', min: 30, max: 36 });
    expect(area).toMatchObject({ operator: '<', value: 33 });
    expect(disks?.caveats?.join(' ')).toContain('single-plane method of disks');
    expect(area?.caveats?.join(' ')).toContain('single-plane area-length method');
  });
  it('C13 flags branch PA targeted perfusion independently of RV thresholds', () => {
    const n = note('repaired-tetralogy-of-fallot', 'differential-pulmonary-flow');
    expect(n.text).toContain('smallest branch PA diameter z score is below −2.5');
    expect(n.text).toContain('from age 10 consider CMR flow measurements');
    expect(n.text).toMatch(
      /12-year-old with RVEDVi 130 mL\/m², preserved RVEF and a branch PA z score of −3 warrants targeted perfusion assessment/,
    );
    expect(n.text).toContain('not stand-alone indications for pulmonary valve replacement');
    expect(n.citation?.locator.table).toBe('6');
    const complementary = note('repaired-tetralogy-of-fallot', 'complementary-imaging');
    expect(complementary.text).toContain('when indicated CMR cannot be performed');
    expect(complementary.text).toContain('lung perfusion scintigraphy');
  });
  it('C14 applies the 2015 interval only to mild unrepaired adult disease and requests imaging of unseen repair sites', () => {
    const n = note('coarctation-of-the-aorta', 'mild-unrepaired-surveillance');
    expect(n.text).toMatch(
      /adults with mild unoperated coarctation not requiring intervention.*annual TTE and CT or MRI every 3–5 years/,
    );
    expect(n.text).toContain('do not extrapolate it to all children or patients after repair');
    const post = note('coarctation-of-the-aorta', 'postoperative-coarctation-surveillance');
    expect(post.text).toMatch(/recurrent narrowing.*thoracic aortic dilatation and aortic dissection/);
    expect(post.text).toContain('solely on a modest Doppler gradient');
    expect(post.text).toContain('CT or MRI is needed to evaluate a repair site');
    expect(post.text).toContain('not a universal postoperative interval');
    expect(post.citation?.locator.section).toBe('VI.B');
  });
});
