import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { formatExpected, modelTable } from '../prosthetics/catalogue';
import { loadContent } from './loader';

const { bundle } = loadContent(join(import.meta.dirname, '../..'));
function valve(id: string) {
  const found = bundle.prosthetics.get(id);
  if (!found) throw new Error(`Missing model ${id}`);
  return found;
}

describe('V23 – clinically unreviewed but source-verified Mayr discharge cohort', () => {
  const magna = valve('aortic-edwards-magna-ease-3300tfx');
  const expected = [
    ['19', '1.08 ± 0.04', 2],
    ['21', '1.37 ± 0.38', 6],
    ['23', '1.76 ± 0.32', 17],
    ['25', '1.81 ± 0.40', 27],
    ['27', '2.11 ± 0.51', 4],
    ['29', 'Single observation: 2.15', 1],
  ] as const;
  it.each(expected)('renders size %s exactly as published', (size, display, n) => {
    const rows = magna.sizes.find((row) => row.size === size)?.values ?? [];
    const observations = rows.filter((entry) => entry.citation.source === 'prosthetic-mayr-2021');
    expect(observations).toHaveLength(2);
    const eoa = observations.find((entry) => entry.parameter === 'prosthetic-eoa');
    expect(eoa).toBeDefined();
    if (!eoa) throw new Error('Missing Mayr EOA');
    expect(formatExpected(eoa)).toBe(display);
    expect(eoa.citation.locator).toMatchObject({ table: '3', page: '4109' });
    expect(observations.every((entry) => entry.studyObservation?.groupN === n)).toBe(true);
    expect(observations.every((entry) => entry.studyObservation?.measurementN === undefined)).toBe(true);
    expect(observations.every((entry) => entry.studyObservation?.reviewStatus === 'draft')).toBe(true);
    expect(eoa.studyObservation?.visit).toBe('Discharge');
    if (size === '29') expect(eoa.sd).toBeUndefined();
  });
  it('distinguishes overlapping cohorts and visits, without inventing 10-year references', () => {
    const table = modelTable(magna, bundle.parameters);
    expect(table.rows).toHaveLength(18);
    expect(table.rows.filter((row) => row.setting === 'Mayr 2021: Discharge')).toHaveLength(6);
    expect(table.rows.some((row) => row.setting?.includes('10 year'))).toBe(false);
    for (const id of ['prosthetic-mayr-2021', 'prosthetic-tsui-2022']) {
      expect(bundle.sources.get(id)?.limitations).toContain('NCT01171625');
      expect(bundle.sources.get(id)?.limitations).toContain('participant overlap is unknown');
    }
  });
});

describe('V24 – supplemental evidence preserves visit and statistic', () => {
  it('retains the four S3UR discharge size groups and original dimensionless index label', () => {
    const s3ur = valve('aortic-sapien-3-ultra-resilia');
    expect(s3ur.sizes.map((row) => row.values[0]?.studyObservation?.groupN)).toEqual([24, 66, 25, 2]);
    for (const row of s3ur.sizes) {
      expect(row.values).toHaveLength(5);
      expect(row.values.every((entry) => entry.studyObservation?.visit === 'Discharge')).toBe(true);
      expect(row.values.every((entry) => entry.statistic === 'median-iqr')).toBe(true);
      const vr = row.values.find((entry) => entry.parameter === 'av-velocity-ratio');
      expect(vr?.caveats?.join(' ')).toContain('dimensionless index');
      expect(vr?.caveats?.join(' ')).toContain('method not specified');
    }
  });
  it('distinguishes the Epic Max 19 mm raw sample mean from the model estimates', () => {
    const epic = valve('aortic-abbott-epic-max');
    expect(epic.sizes.map((row) => row.values[0]?.studyObservation?.implantedN)).toEqual([5, 36, 88, 68]);
    expect(epic.sizes.map((row) => (row.values[0] === undefined ? undefined : formatExpected(row.values[0])))).toEqual([
      'Sample mean: 13.3',
      'Model estimate: 11.0',
      'Model estimate: 8.9',
      'Model estimate: 8.2',
    ]);
    for (const row of epic.sizes) {
      expect(row.values[0]?.studyObservation?.measurementN).toBeUndefined();
      expect(row.values[0]?.caveats?.join(' ')).toContain('189 patients contributed 393 echo recordings');
    }
  });
});

describe('V25 – context of pulmonary obstruction flags', () => {
  const topic = bundle.topics.get('prosthetic-tricuspid-and-pulmonary-valves');
  it('preserves Table 15 valve-specific boundaries and all qualitative/serial domains', () => {
    expect(topic?.status).toBe('draft');
    const check = topic?.blocks?.find((block) => block.id === 'pulmonary-stenosis-assessment');
    if (check?.type !== 'criteria-checklist') throw new Error('Missing checklist');
    const texts = check.criteria.map((criterion) => criterion.text).join(' ');
    for (const domain of [
      'leaflet abnormality',
      'turbulent jet',
      'PW Doppler',
      'DVI',
      'RV systolic pressure',
      'RV enlargement',
      'matched postoperative baseline',
    ]) {
      expect(texts).toContain(domain);
    }
    for (const [id, velocity, gradient] of [
      ['pulmonary-stenosis-bioprosthesis', 3.2, 20],
      ['pulmonary-stenosis-homograft', 2.5, 15],
    ] as const) {
      const block = topic?.blocks?.find((entry) => entry.id === id);
      if (block?.type !== 'grading-table') throw new Error('Missing Table 15');
      expect(
        block.values
          .filter((entry) => entry.grade === 'Possible obstruction')
          .map((entry) => [entry.operator, entry.value]),
      ).toEqual([
        ['>=', velocity],
        ['>=', gradient],
      ]);
      expect(block.values.flatMap((entry) => entry.caveats ?? []).join(' ')).toContain(
        '2.7 m/s and mean gradient 17 mmHg',
      );
    }
    const catalogue = valve('pulmonary-bioprosthetic-valves');
    expect(catalogue.sizes[0]?.values.map((entry) => [entry.operator, entry.value])).toEqual([
      ['<', 15],
      ['<', 2.2],
    ]);
    expect(2.7).toBeLessThan(3.2);
    expect(17).toBeLessThan(20);
    expect(2.7).toBeGreaterThanOrEqual(2.5);
    expect(17).toBeGreaterThanOrEqual(15);
  });
});

describe('Catalogue open source checks from independent validation', () => {
  it('retains the SME-reviewed Eriksson Table 2 size-specific rest EOA and analysed group n at seven months', () => {
    const rows = valve('aortic-homograft').sizes.flatMap((size) =>
      size.values
        .filter((entry) => entry.citation.source === 'prosthetic-eriksson-1998')
        .map((entry) => [
          size.size,
          entry.mean,
          entry.sd,
          entry.studyObservation?.groupN,
          entry.studyObservation?.visit,
          entry.studyObservation?.reviewStatus,
        ]),
    );
    expect(rows).toEqual([
      ['17-19', 1.7, 0.3, 16, '7 months', 'reviewed'],
      ['20-21', 2.3, 0.4, 22, '7 months', 'reviewed'],
      ['22-23', 2.5, 0.3, 12, '7 months', 'reviewed'],
      ['24-27', 2.7, 0.3, 7, '7 months', 'reviewed'],
    ]);
  });
  it('retains all 20 SME-reviewed Blauwet Table 1 Hancock II cells (all-patient subgroup)', () => {
    const hk = valve('mitral-medtronic-hancock-ii');
    expect(hk.sizes.map((size) => size.values[0]?.studyObservation?.groupN)).toEqual([3, 10, 18, 5]);
    expect(hk.sizes.map((size) => size.values.map((entry) => [entry.parameter, entry.mean, entry.sd]))).toEqual([
      [
        ['mitral-mean-gradient', 5.7, 3.21],
        ['mitral-peak-velocity', 1.7, 0.26],
        ['pressure-half-time', 73, 10.4],
        ['prosthetic-eoa', 1.44, 0.59],
        ['prosthetic-mitral-vti-ratio', 2.0, 0.55],
      ],
      [
        ['mitral-mean-gradient', 7.4, 2.59],
        ['mitral-peak-velocity', 2.0, 0.31],
        ['pressure-half-time', 91, 16.9],
        ['prosthetic-eoa', 1.51, 0.32],
        ['prosthetic-mitral-vti-ratio', 2.2, 0.58],
      ],
      [
        ['mitral-mean-gradient', 6.3, 2.06],
        ['mitral-peak-velocity', 1.9, 0.23],
        ['pressure-half-time', 69, 16.8],
        ['prosthetic-eoa', 1.8, 0.69],
        ['prosthetic-mitral-vti-ratio', 2.4, 0.71],
      ],
      [
        ['mitral-mean-gradient', 6.8, 2.17],
        ['mitral-peak-velocity', 1.9, 0.56],
        ['pressure-half-time', 87, 16.2],
        ['prosthetic-eoa', 1.58, 0.31],
        ['prosthetic-mitral-vti-ratio', 2.7, 0.28],
      ],
    ]);
    expect(
      hk.sizes.every((size) => size.values.every((entry) => entry.studyObservation?.reviewStatus === 'reviewed')),
    ).toBe(true);
  });
});
