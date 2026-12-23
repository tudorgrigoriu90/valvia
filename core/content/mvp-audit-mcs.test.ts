import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';

interface Value {
  parameter: string;
  operator: string;
  value: number;
  unit: string;
  context: string;
  interpretation?: string;
  caveats?: string[];
  citation: { source: string; locator: { figure?: string } };
}
interface Block {
  id: string;
  title: string;
  text?: string;
  values?: Value[];
  citation?: { source: string; locator: { figure?: string; page?: string } };
}
interface Topic {
  status: string;
  lastReviewed?: string;
  blocks: Block[];
}
const topic = parse(
  readFileSync(join(import.meta.dirname, '../../content/topics/left-ventricular-assist-devices.yaml'), 'utf8'),
) as Topic;
function block(id: string): Block {
  const b = topic.blocks.find((b) => b.id === id);
  if (!b) throw new Error(id + ' missing');
  return b;
}

describe('MVP audit C09 and C12: VA ECMO / continuous-flow LVAD safety', () => {
  it('C09 displays the surveillance and low-flow work-up before weaning predictors', () => {
    const surveillance = block('va-ecmo-surveillance');
    expect(surveillance.text).toMatch(/LV and LA size.*stasis.*thrombus.*MR severity.*aortic valve opening frequency/);
    expect(surveillance.text).toMatch(/valve remains closed.*aortic root.*stasis or thrombus/);
    expect(surveillance.text).toMatch(/newly implanted left-sided prosthetic valves.*thrombosis and dysfunction/i);
    expect(surveillance.text).toMatch(
      /low ECMO flow.*volume status.*cannula displacement or obstruction.*pericardial fluid or clot.*multiple views.*loculated/,
    );
    expect(surveillance.text).toMatch(
      /distending LV.*absent aortic valve opening.*spontaneous echo contrast.*immediate review by the mechanical-support team/,
    );
    expect(surveillance.citation).toMatchObject({
      source: 'ase-2024-lvad-tmcs',
      locator: { figure: '34', page: '850–852, 861' },
    });
    for (const id of ['tmcs-weaning', 'ecmo-weaning']) {
      const predictors = block(id);
      expect(topic.blocks.indexOf(surveillance)).toBeLessThan(topic.blocks.indexOf(predictors));
      expect(predictors.title).toContain('not clearance to wean');
      for (const row of predictors.values ?? []) {
        expect(row.interpretation).toMatch(
          /distending LV.*aortic valve opening.*spontaneous echo contrast.*immediate mechanical-support team review/,
        );
      }
    }
  });

  it('C12 uses strict alternative S/D ratio and diastolic acceleration thresholds, without grading an exact boundary', () => {
    const values = block('ar-on-support').values ?? [];
    const ratio = values.find((row) => row.parameter === 'lvad-outflow-sd-ratio');
    const acceleration = values.find((row) => row.parameter === 'lvad-outflow-diastolic-acceleration');
    expect(ratio).toMatchObject({ operator: '<', value: 5, unit: '1' });
    expect(acceleration).toMatchObject({ operator: '>', value: 49, unit: 'cm/s²' });
    if (!ratio || !acceleration) throw new Error('Missing LVAD Doppler criteria');
    const supports = (r: number, a: number) => r < ratio.value || a > acceleration.value;
    expect(5.2 < ratio.value).toBe(false);
    expect(52 > acceleration.value).toBe(true);
    expect(supports(5.2, 52)).toBe(true);
    expect(supports(4.9, 48)).toBe(true);
    expect(supports(5, 49)).toBe(false);
    for (const row of values) {
      expect(row.interpretation).toMatch(
        /Either criterion.*single-centre.*not a standalone grade or pump adjustment indication/,
      );
      expect(row.citation).toMatchObject({ source: 'ase-2024-lvad-tmcs', locator: { figure: '30' } });
    }
  });

  it('C12 defines how to obtain each measure and makes the integrated assessment and limitations explicit', () => {
    const method = block('ar-on-support-method');
    expect(method.text).toMatch(/high parasternal window.*within 1–1\.5 cm of the graft anastomosis/);
    expect(method.text).toMatch(/peak systolic velocity by peak end-diastolic velocity/);
    expect(method.text).toMatch(/velocity slope from the beginning to the end of diastole in cm\/s²/);
    expect(method.text).toMatch(/ratio 5\.2 with acceleration 52 cm\/s² meets the acceleration criterion alone/);
    expect(method.text).toMatch(
      /Ratio 5\.0 and acceleration 49 cm\/s² meet neither strict comparison; this does not exclude AR/,
    );
    expect(method.text).toMatch(/single-centre work; further validation is lacking/);
    expect(method.text).toMatch(/Integrate with valve imaging, other Doppler findings and haemodynamics/);
    expect(method.text).toMatch(/Neither criterion alone should direct pump adjustment/);
    expect(method.citation).toMatchObject({ source: 'ase-2024-lvad-tmcs', locator: { figure: '30' } });
    expect(topic.status).toBe('published');
    expect(topic.lastReviewed).toBe('2026-12-23');
  });
});
