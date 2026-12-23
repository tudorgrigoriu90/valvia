import { mkdtempSync, mkdirSync, cpSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { loadContent } from '../content/loader';
import { getValidator } from '../content/schemas';
import {
  checkMethod,
  publicPreviewMethod,
  publishedFigure,
  figureName,
  methodDigest,
  safeFigure,
  visibleMethods,
  atlasRoutes,
  methodsForParameter,
  methodsForView,
} from './atlas';
import type { MeasurementMethod } from '../../schema/generated/measurement';

const record: MeasurementMethod = {
  id: 'example-plax',
  parameter: 'lvedd',
  referenceAssociation: { topic: 'lv-dimensions-and-volumes', block: 'normal-values-2d' },
  age: 'adult',
  modality: 'Echo',
  route: 'TTE',
  technique: '2D',
  requiredViews: ['plax'],
  phase: 'Example phase',
  timing: 'Example timing',
  steps: ['Example step'],
  qualityCheck: 'Example check',
  figure: { asset: 'example', alt: 'Example alternative', caption: 'Example caption' },
  evidence: [
    {
      source: 'ase-eacvi-2015-chamber-quantification',
      locator: 'Example locator',
      supports: ['timing', 'steps', 'qualityCheck', 'figure', 'scope', 'phase'],
    },
  ],
  review: { status: 'draft' },
};
const svg =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><title>Example</title><path d="M0 0L10 10" stroke="#000"/></svg>';
const bundle = loadContent(process.cwd()).bundle;
const approval = (method: MeasurementMethod = record, bytes: string = svg): MeasurementMethod => ({
  ...method,
  review: { status: 'approved', reviewer: 'ovidiu40k', date: '2026-12-23', digest: methodDigest(method, bytes) },
});

describe('measurement atlas', () => {
  it('validates a separate record and rejects missing scope, empty steps and incomplete approval', () => {
    const validate = getValidator('measurement');
    expect(validate(record)).toBe(true);
    expect(validate({ ...record, steps: [] })).toBe(false);
    expect(validate({ ...record, age: 'paediatric' })).toBe(false);
    expect(validate({ ...record, timing: ' ' })).toBe(false);
    expect(validate({ ...record, review: { status: 'approved' } })).toBe(false);
    expect(validate(approval())).toBe(true);
  });
  it('binds only the exact current parameter, host and evidence', () => {
    expect(checkMethod(record, svg, bundle)).toEqual([]);
    for (const invalid of [
      { ...record, parameter: 'nonsense' },
      { ...record, referenceAssociation: { ...record.referenceAssociation, block: 'lv-acquisition-context' } },
      { ...record, referenceAssociation: { ...record.referenceAssociation, topic: 'not-a-topic' } },
      { ...record, parameter: 'tapse' },
      { ...record, evidence: [{ ...record.evidence[0], source: 'not-a-source' }] },
      { ...record, evidence: [{ ...record.evidence[0], supports: ['steps'] }] },
    ] as MeasurementMethod[])
      expect(checkMethod(invalid, svg, bundle).length).toBeGreaterThan(0);
    expect(checkMethod(record, undefined, bundle).length).toBeGreaterThan(0);
  });
  it('allows only simple static drawing elements and attribute values', () => {
    expect(safeFigure(svg)).toBe(true);
    for (const bad of [
      svg.replace('<title>', '<script>'),
      svg.replace('<title>', '<foreignObject>'),
      svg.replace('stroke="#000"', 'onclick="evil()"'),
      svg.replace('stroke="#000"', 'fill="url(https://example.org/a)"'),
      svg.replace('stroke="#000"', 'href="//example.org/a"'),
      svg.replace('stroke="#000"', 'style="fill:red"'),
      svg.replace('stroke="#000"', 'fill="&#x75;rl(x)"'),
      '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + svg,
      svg + '<svg/>',
      svg.replace('</svg>', ''),
      svg.replace('xmlns="http://www.w3.org/2000/svg"', 'xmlns="https://evil.example"'),
    ])
      expect(safeFigure(bad)).toBe(false);
  });
  it('suppresses drafts in ordinary builds; approval binds the actual artwork and all method content', () => {
    const approved = approval();
    expect(checkMethod(approved, svg, bundle)).toEqual([]);
    expect(visibleMethods([{ method: record, svg }], false)).toEqual([]);
    expect(visibleMethods([{ method: record, svg }], true)).toHaveLength(1);
    expect(visibleMethods([{ method: approved, svg }], false)).toHaveLength(1);
    expect(checkMethod({ ...approved, timing: 'changed' }, svg, bundle)).not.toEqual([]);
    expect(checkMethod(approved, svg.replace('10 10', '9 9'), bundle)).not.toEqual([]);
    expect(checkMethod({ ...approved, figure: { ...approved.figure, alt: 'changed' } }, svg, bundle)).not.toEqual([]);
  });
});

it('validates current evidence independently of the reader’s society filter', () => {
  const tapse: MeasurementMethod = {
    ...record,
    id: 'example-tapse',
    parameter: 'tapse',
    referenceAssociation: { topic: 'rv-systolic-function', block: 'ase-2025-grading' },
    technique: 'M-mode',
    requiredViews: ['rv-focused-a4c'],
    evidence: [
      { source: 'ase-2025-right-heart', locator: 'Example', supports: ['scope', 'steps', 'qualityCheck', 'figure'] },
      { source: 'ase-eacvi-2015-chamber-quantification', locator: 'Example', supports: ['phase', 'timing'] },
    ],
  };
  expect(checkMethod(tapse, svg, bundle)).toEqual([]);

  const source = bundle.sources.get('ase-2025-right-heart');
  if (!source) throw new Error('test source missing');
  expect(
    checkMethod(tapse, svg, {
      ...bundle,
      sources: new Map([...bundle.sources, [source.id, { ...source, status: 'withdrawn' }]]),
    }),
  ).not.toEqual([]);
});

it('common loader validates draft assets, binds exact record, rejects stale approval and missing asset', () => {
  const root = mkdtempSync(join(tmpdir(), 'atlas-fixture-'));
  try {
    for (const dir of ['topics', 'parameters', 'sources']) mkdirSync(join(root, 'content', dir), { recursive: true });
    const sourceFile = 'sources/ase-eacvi-2015-chamber-quantification.yaml';
    const parameterFile = 'parameters/lvedd.yaml';
    for (const file of [sourceFile, parameterFile])
      cpSync(join(process.cwd(), 'content', file), join(root, 'content', file));
    writeFileSync(
      join(root, 'content', 'topics', 'lv-dimensions-and-volumes.yaml'),
      `id: lv-dimensions-and-volumes
slug: lv-dimensions-and-volumes
title: Fixture host
parent: null
order: 0
population: adult
wave: W1
status: published
blocks:
  - id: normal-values-2d
    type: normal-range-table
    tag: NORM
    values:
      - parameter: lvedd
        context: normal-range
        operator: range
        min: 42
        max: 58
        unit: mm
        modality: Echo
        population: { ageGroup: adult }
        citation: { source: ase-eacvi-2015-chamber-quantification, locator: { table: '2' } }
`,
    );
    const target = join(root, 'content', 'measurements');
    mkdirSync(join(target, 'figures'), { recursive: true });
    const file = join(target, record.id + '.yaml');
    const image = join(target, 'figures', 'example.svg');
    writeFileSync(file, JSON.stringify(record));
    writeFileSync(image, svg);
    expect(loadContent(root).bundle.measurements.get(record.id)?.method.review.status).toBe('draft');
    writeFileSync(file, JSON.stringify(approval()));
    expect(loadContent(root).bundle.measurements.get(record.id)?.method.review.status).toBe('approved');
    writeFileSync(image, svg.replace('10 10', '9 9'));
    expect(
      loadContent(root).problems.some((p) => p.rule === 'measurement-method' && p.message.includes('digest')),
    ).toBe(true);
    rmSync(image);
    expect(loadContent(root).problems.some((p) => p.rule === 'measurement-method' && p.message.includes('SVG'))).toBe(
      true,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

it('pins the three pilot identities to their specified parameter, technique, required views and exact block', () => {
  const lavi: MeasurementMethod = {
    ...record,
    id: 'lavi-biplane-adult',
    parameter: 'la-volume-index',
    referenceAssociation: { topic: 'left-atrium', block: 'la-volume-grading' },
    requiredViews: ['la-focused-a4c', 'la-focused-a2c'],
  };
  expect(checkMethod(lavi, svg, bundle)).toEqual([]);
  expect(checkMethod({ ...lavi, requiredViews: ['la-focused-a4c'] }, svg, bundle)).not.toEqual([]);
  const tapse: MeasurementMethod = {
    ...record,
    id: 'tapse-mmode-adult',
    parameter: 'tapse',
    referenceAssociation: { topic: 'rv-systolic-function', block: 'ase-2025-grading' },
    technique: 'M-mode',
    requiredViews: ['rv-focused-a4c'],
    evidence: [
      { source: 'ase-2025-right-heart', locator: 'Example', supports: ['scope', 'steps', 'qualityCheck', 'figure'] },
      { source: 'ase-eacvi-2015-chamber-quantification', locator: 'Example', supports: ['phase', 'timing'] },
    ],
  };
  expect(checkMethod(tapse, svg, bundle)).toEqual([]);
  expect(checkMethod({ ...tapse, technique: '2D' }, svg, bundle)).not.toEqual([]);
  expect(
    checkMethod(
      { ...tapse, referenceAssociation: { ...tapse.referenceAssociation, block: 'abnormality-thresholds' } },
      svg,
      bundle,
    ),
  ).not.toEqual([]);
  expect(checkMethod({ ...tapse, evidence: record.evidence }, svg, bundle)).not.toEqual([]);
  expect(checkMethod({ ...record, id: 'lvedd-2d-plax-adult' }, svg, bundle)).toEqual([]);
});

it('generates standalone paths only from visible records, with no empty directory', () => {
  const first = { method: approval(), svg } as const;
  const draft = { method: { ...record, id: 'hidden-test' }, svg } as const;
  expect(atlasRoutes([], false)).toEqual([]);
  expect(atlasRoutes([draft], false)).toEqual([]);
  expect(atlasRoutes([first, draft], false)).toEqual([undefined, record.id]);
  expect(atlasRoutes([first, draft], true)).toEqual([undefined, record.id, 'hidden-test']);
  expect(methodsForParameter([first, draft], 'lvedd')).toHaveLength(2);
  expect(methodsForView([first, draft], 'rv-focused-a4c')).toEqual([]);
  expect(methodsForView([first], 'plax')).toEqual([first]);
});

it('rejects a collision with the reserved standalone route even for an unpublished clinical root', () => {
  const topic = bundle.topics.get('lv-dimensions-and-volumes');
  if (!topic) throw new Error('test topic missing');
  const roots = new Map(bundle.topics);
  roots.set('future-root', { ...topic, id: 'future-root', slug: 'measurement-atlas', parent: null, status: 'draft' });
  expect(checkMethod(record, svg, { ...bundle, topics: roots })).toContain(
    'Measurement Atlas route collides with existing topic',
  );
});

it('permits only the three explicitly authorized draft revisions, never a changed or unrelated draft', () => {
  const expected = new Map([
    ['lvedd-2d-plax-adult', 'd074caa2099cd7550861cf44702658568b489c6b8f73eaa02621a81dd3e53303'],
    ['lavi-biplane-adult', 'd7c4b9645a6b9b58a7f101dbd06436e7333d0d6f116899becd8fbb5f232a28a5'],
    ['tapse-mmode-adult', '7b9386bae6ca0a52e494816bb943ba14855966d0a7d18748bf52cdc26b95357a'],
  ]);
  expect(publicPreviewMethod({ method: record, svg })).toBe(false);
  // Data-only SME review PRs and draft withdrawal remain possible without a test/code update.
  for (const entry of bundle.measurements.values()) {
    const pilot = { ...entry, method: { ...entry.method, review: { status: 'draft' as const } } };
    const exact = expected.get(pilot.method.id) === methodDigest(pilot.method, pilot.svg);
    expect(publicPreviewMethod(pilot)).toBe(exact);
    expect(visibleMethods([pilot], false)).toEqual(exact ? [pilot] : []);
    expect(atlasRoutes([pilot], false)).toEqual(exact ? [undefined, pilot.method.id] : []);
    expect(publicPreviewMethod({ ...pilot, method: { ...pilot.method, timing: 'changed' } })).toBe(false);
    expect(publicPreviewMethod({ ...pilot, svg: pilot.svg + '\n' })).toBe(false);
    const approved = { ...pilot, method: approval(pilot.method, pilot.svg) };
    expect(publicPreviewMethod(approved)).toBe(false);
    expect(publishedFigure(approved)).toBe(pilot.svg);
    if (exact) {
      const output = publishedFigure(pilot);
      expect(safeFigure(output)).toBe(true);
      expect(output).toContain('Not yet clinically reviewed');
      expect(output).toContain('Not for clinical use');
      expect(figureName(pilot)).not.toBe(figureName(approved));
    }
  }
});
