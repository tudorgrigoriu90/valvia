import { describe, expect, it } from 'vitest';
import type { Parameter } from '../../schema/generated/parameter';
import type { LoadedExpectedValue, LoadedProsthetic } from '../content/types';
import {
  buildCatalogue,
  catalogueGroup,
  cataloguePages,
  formatExpected,
  modelSlug,
  modelTable,
  sizeIndex,
  sizeLabel,
  tableSections,
} from './catalogue';

const value = (overrides: Partial<LoadedExpectedValue> = {}): LoadedExpectedValue => ({
  parameter: 'prosthetic-eoa',
  statistic: 'mean-sd',
  mean: 1.4,
  sd: 0.3,
  unit: 'cm²',
  modality: 'Echo',
  population: { ageGroup: 'adult' },
  citation: { source: 'ase-2024-prosthetic', locator: { table: 'A4' } },
  published: { mean: '1.40', sd: '0.30' },
  ...overrides,
});

const valve = (overrides: Partial<LoadedProsthetic>): LoadedProsthetic => ({
  id: 'x',
  name: 'X',
  position: 'aortic',
  type: 'bioprosthetic-stented',
  sizes: [{ size: '21', values: [value()] }],
  ...overrides,
});

const PARAMETERS = new Map<string, Parameter>([
  [
    'prosthetic-eoa',
    {
      id: 'prosthetic-eoa',
      name: 'Effective orifice area',
      abbreviation: 'EOA',
      quantity: 'area',
      unit: 'cm²',
      modalities: ['Echo'],
    },
  ],
  [
    'aortic-mean-gradient',
    { id: 'aortic-mean-gradient', name: 'Mean gradient', quantity: 'pressure', unit: 'mmHg', modalities: ['Echo'] },
  ],
]);

describe('catalogueGroup (CH-80)', () => {
  it.each([
    ['mechanical', 'mechanical'],
    ['bioprosthetic-stented', 'bioprosthetic'],
    ['bioprosthetic-stentless', 'bioprosthetic'],
    ['homograft', 'bioprosthetic'],
    ['valved-conduit', 'bioprosthetic'],
    ['transcatheter', 'transcatheter'],
  ] as const)('puts %s valves under %s', (type, group) => {
    expect(catalogueGroup(type)).toBe(group);
  });
});

describe('buildCatalogue', () => {
  const valves = [
    valve({
      id: 'aortic-sorin-bicarbon',
      name: 'Sorin Bicarbon',
      manufacturer: 'Sorin',
      model: 'Bicarbon',
      type: 'mechanical',
    }),
    valve({ id: 'aortic-edwards-mosaic', name: 'Edwards Mosaic', manufacturer: 'Edwards', model: 'Mosaic' }),
    valve({ id: 'aortic-abbott-epic', name: 'Abbott Epic', manufacturer: 'Abbott', model: 'Epic' }),
    valve({ id: 'aortic-homograft', name: 'Homograft', type: 'homograft' }),
    valve({
      id: 'mitral-sapien-3',
      name: 'SAPIEN 3',
      manufacturer: 'Edwards',
      model: 'SAPIEN 3',
      position: 'mitral',
      type: 'transcatheter',
    }),
  ];
  const catalogue = buildCatalogue(valves);

  it('lists all four positions in anatomical order, including those without models', () => {
    expect(catalogue.map((p) => [p.id, p.label])).toEqual([
      ['aortic', 'Aortic'],
      ['mitral', 'Mitral'],
      ['tricuspid', 'Tricuspid'],
      ['pulmonary', 'Pulmonary'],
    ]);
    expect(catalogue[2]?.groups).toEqual([]);
  });

  it('groups by bioprosthetic, mechanical and transcatheter, then manufacturer (as printed), then model', () => {
    const aortic = catalogue[0];
    expect(aortic?.groups.map((g) => g.label)).toEqual(['Bioprosthetic', 'Mechanical']);
    const bio = aortic?.groups[0];
    expect(bio?.manufacturers.map((m) => [m.id, m.label])).toEqual([
      ['abbott', 'Abbott'],
      ['edwards', 'Edwards'],
      ['other', 'Other or not specified'],
    ]);
    expect(bio?.manufacturers[1]?.models.map((v) => v.id)).toEqual(['aortic-edwards-mosaic']);
    expect(catalogue[1]?.groups.map((g) => g.id)).toEqual(['transcatheter']);
  });

  it('counts models per position and group', () => {
    expect(catalogue[0]?.count).toBe(4);
    expect(catalogue[0]?.groups[1]?.count).toBe(1);
  });
});

describe('modelSlug', () => {
  it('uses the model name, lower-case and hyphenated', () => {
    expect(modelSlug(valve({ name: 'Carpentier Edwards Perimount', model: 'Perimount 2700' }))).toBe('perimount-2700');
    expect(modelSlug(valve({ name: 'St. Jude Medical Regent' }))).toBe('st-jude-medical-regent');
  });
});

describe('formatExpected', () => {
  it('shows numbers exactly as published', () => {
    expect(formatExpected(value())).toBe('1.40 ± 0.30');
    expect(formatExpected(value({ statistic: 'mean', mean: 8, published: { mean: '8' } }))).toBe('8');
    expect(
      formatExpected(
        value({ statistic: 'median-iqr', median: 7, q1: 6, q3: 9, published: { median: '7', q1: '6', q3: '9' } }),
      ),
    ).toBe('7 (6–9)');
    expect(
      formatExpected(value({ statistic: 'threshold', operator: '<', value: 2.5, published: { value: '2.5' } })),
    ).toBe('< 2.5');
    expect(
      formatExpected(value({ statistic: 'threshold', operator: '<=', value: 4, published: { value: '4.0' } })),
    ).toBe('≤ 4.0');
  });
});

describe('sizeLabel', () => {
  it('adds mm to plain numbers and ranges, and keeps printed labels', () => {
    expect(sizeLabel('21')).toBe('21 mm');
    expect(sizeLabel('19-21')).toBe('19–21 mm');
    expect(sizeLabel('S (21)')).toBe('S (21)');
    expect(sizeLabel('All sizes')).toBe('All sizes');
  });
});

describe('modelTable', () => {
  it('has one column per parameter in first-seen order and one row per size (and setting)', () => {
    const table = modelTable(
      valve({
        sizes: [
          {
            size: '21',
            values: [
              value({
                parameter: 'aortic-mean-gradient',
                unit: 'mmHg',
                mean: 19.1,
                sd: 8.2,
                published: { mean: '19.1', sd: '8.2' },
              }),
              value(),
            ],
          },
          { size: '23', values: [value({ caveats: ['Limited data.'] })] },
          { size: 'All', values: [value({ setting: 'valve-in-valve, 1 year' })] },
        ],
      }),
      PARAMETERS,
    );
    expect(table.columns).toEqual([
      { parameter: 'aortic-mean-gradient', label: 'Mean gradient', name: 'Mean gradient', unit: 'mmHg' },
      { parameter: 'prosthetic-eoa', label: 'EOA', name: 'Effective orifice area', unit: 'cm²' },
    ]);
    expect(table.rows.map((r) => [r.size, r.setting, r.cells.map((c) => c?.text ?? null)])).toEqual([
      ['21 mm', undefined, ['19.1 ± 8.2', '1.40 ± 0.30']],
      ['23 mm', undefined, [null, '1.40 ± 0.30']],
      ['All', 'valve-in-valve, 1 year', [null, '1.40 ± 0.30']],
    ]);
    expect(table.rows[1]?.cells[1]?.footnotes).toEqual([1]);
    expect(table.footnotes).toEqual(['Limited data.']);
  });

  it('keeps the column order of the source even when early sizes skip a column', () => {
    const mean = value({
      parameter: 'aortic-mean-gradient',
      unit: 'mmHg',
      mean: 9.7,
      sd: 4.2,
      published: { mean: '9.7', sd: '4.2' },
    });
    const peak = value({
      parameter: 'aortic-peak-gradient',
      unit: 'mmHg',
      mean: 1.7,
      sd: 0.3,
      published: { mean: '1.7', sd: '0.3' },
    });
    const table = modelTable(
      valve({
        sizes: [
          { size: '17-19', values: [mean, value()] },
          { size: '22', values: [peak, value()] },
        ],
      }),
      PARAMETERS,
    );
    expect(table.columns.map((c) => c.parameter)).toEqual([
      'aortic-mean-gradient',
      'aortic-peak-gradient',
      'prosthetic-eoa',
    ]);
  });

  it('falls back to first appearance when sizes list the columns in contradicting orders', () => {
    const mean = value({ parameter: 'aortic-mean-gradient', unit: 'mmHg', published: { mean: '9', sd: '4' } });
    const table = modelTable(
      valve({
        sizes: [
          { size: '21', values: [mean, value()] },
          { size: '23', values: [value(), mean] },
        ],
      }),
      PARAMETERS,
    );
    expect(table.columns.map((c) => c.parameter)).toEqual(['aortic-mean-gradient', 'prosthetic-eoa']);
  });

  it('shows the unit in the cell when a value uses another unit than the column', () => {
    const table = modelTable(
      valve({
        sizes: [
          { size: '21', values: [value()] },
          { size: '23', values: [value({ unit: 'mm²', mean: 140, sd: 30, published: { mean: '140', sd: '30' } })] },
        ],
      }),
      PARAMETERS,
    );
    expect(table.rows[1]?.cells[0]?.text).toBe('140 ± 30 mm²');
  });

  it('falls back to the parameter id when a parameter is unknown', () => {
    const table = modelTable(valve({ sizes: [{ size: '21', values: [value({ parameter: 'mystery' })] }] }), PARAMETERS);
    expect(table.columns[0]?.label).toBe('mystery');
  });
});

describe('cataloguePages', () => {
  const valves = [
    valve({
      id: 'aortic-medtronic-advantage-23',
      name: 'Medtronic Advantage',
      manufacturer: 'Medtronic',
      model: 'Advantage',
      type: 'mechanical',
    }),
    valve({
      id: 'aortic-medtronic-advantage-27',
      name: 'Medtronic Advantage',
      manufacturer: 'Medtronic',
      model: 'Advantage',
      type: 'mechanical',
    }),
    valve({ id: 'aortic-abbott-epic', name: 'Abbott Epic', manufacturer: 'Abbott', model: 'Epic' }),
  ];
  const pages = cataloguePages(buildCatalogue(valves));

  it('creates a page per position, group, manufacturer and model, as path segments', () => {
    expect(pages.map((p) => p.segments.join('/'))).toEqual([
      'aortic',
      'aortic/bioprosthetic',
      'aortic/bioprosthetic/abbott',
      'aortic/bioprosthetic/abbott/epic',
      'aortic/mechanical',
      'aortic/mechanical/medtronic',
      'aortic/mechanical/medtronic/advantage',
      'aortic/mechanical/medtronic/advantage-2',
      'mitral',
      'tricuspid',
      'pulmonary',
    ]);
  });

  it('carries the context each page needs', () => {
    const model = pages.find((p) => p.segments.join('/') === 'aortic/bioprosthetic/abbott/epic');
    expect(model?.kind).toBe('model');
    expect(model?.valve?.id).toBe('aortic-abbott-epic');
    expect(model?.manufacturer?.label).toBe('Abbott');
    expect(pages.find((p) => p.segments.join('/') === 'aortic/mechanical')?.kind).toBe('group');
  });
});

describe('size row anchors (audit 20)', () => {
  const table = modelTable(
    valve({
      sizes: [
        { size: '23', values: [value({ setting: 'native aortic stenosis' })] },
        { size: '26', values: [value({ setting: 'native aortic stenosis' })] },
        { size: 'M (23)', values: [value()] },
        { size: '19-21', values: [value()] },
        { size: 'All', values: [value({ setting: 'native aortic stenosis' })] },
        { size: 'All', values: [value({ setting: 'valve-in-valve, 1 year after the procedure' })] },
      ],
    }),
    PARAMETERS,
  );

  it('gives every row a stable, unique anchor; repeated sizes add their setting', () => {
    expect(table.rows.map((r) => r.id)).toEqual([
      'size-23',
      'size-26',
      'size-m-23',
      'size-19-21',
      'size-all-native-aortic-stenosis',
      'size-all-valve-in-valve-1-year-after-the-procedure',
    ]);
  });

  it('indexes only sizes printed as one number, never ranges or pooled rows', () => {
    expect(sizeIndex(table.rows)).toBe('23=size-23;26=size-26;23=size-m-23');
  });

  it('sections a table only when it mixes cohorts that each form one block, in source order', () => {
    expect(tableSections(table.rows)).toBeUndefined();
    const blocks = table.rows.filter((r) => r.setting !== undefined).slice(1);
    expect(tableSections(blocks)?.map((s) => [s.setting, s.rows.map((r) => r.id)])).toEqual([
      ['native aortic stenosis', ['size-26', 'size-all-native-aortic-stenosis']],
      ['valve-in-valve, 1 year after the procedure', ['size-all-valve-in-valve-1-year-after-the-procedure']],
    ]);
    expect(tableSections(blocks.slice(0, 2))).toBeUndefined();
  });
});

it('formats draft study observations with exact denominator and cohort, distinguishing estimates', () => {
  const obs = value({
    statistic: 'model-estimate',
    value: 8.9,
    published: { value: '8.9' },
    setting: 'Early postimplant',
    studyObservation: { reviewStatus: 'draft', visit: 'Early postimplant', implantedN: 88 },
  });
  const table = modelTable(valve({ sizes: [{ size: '23', values: [obs] }] }), PARAMETERS);
  expect(table.rows[0]).toMatchObject({
    studyEvidence: true,
    setting: 'Early postimplant',
    cells: [{ text: 'Model estimate: 8.9 (implants n=88)' }],
  });
});

it('keeps individual citations attached to populated cells of a mixed-source model', () => {
  const table = modelTable(
    valve({
      sizes: [
        {
          size: '23',
          values: [
            value({ citation: { source: 'study', locator: { table: '2' } } }),
            value({
              parameter: 'aortic-mean-gradient',
              unit: 'mmHg',
              citation: { source: 'ase', locator: { table: 'A4' } },
            }),
          ],
        },
      ],
    }),
    PARAMETERS,
  );
  expect(table.rows[0]?.cells.map((cell) => cell?.citation?.source)).toEqual(['study', 'ase']);
});

it('distinguishes confirmed SME review from a mixed reviewed and draft study row', () => {
  const reviewed = value({
    setting: 'Within 30 days',
    studyObservation: { reviewStatus: 'reviewed', lastReviewed: '2026-12-23', visit: 'Within 30 days' },
  });
  const draft = value({
    parameter: 'aortic-mean-gradient',
    setting: 'Within 30 days',
    studyObservation: { reviewStatus: 'draft', visit: 'Within 30 days' },
  });
  const table = modelTable(
    valve({
      sizes: [
        { size: '23', values: [reviewed] },
        { size: '25', values: [reviewed, draft] },
      ],
    }),
    PARAMETERS,
  );
  expect(table.rows[0]).toMatchObject({ studyEvidence: true, studyReviewed: true });
  expect(table.rows[1]).toMatchObject({ studyEvidence: true });
  expect(table.rows[1]?.studyReviewed).toBeUndefined();
});
