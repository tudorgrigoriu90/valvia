import type { Intake } from './review-queue';
import type { ContentBundle } from '../content/types';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { digestAnalysis, verifyAnalysis, projectAnalysis } from './analysis-education';
import { REHEARSAL_METHOD_IDS } from './release-projection';
const seal = verifyAnalysis(JSON.parse(readFileSync('release/analysis-draft/manifest.json', 'utf8')));
it('analysis-only collection retains scoped source facts, no full methods or clinical approval', () => {
  expect(seal.payload.groups).toHaveLength(24);
  expect(seal.payload.groups.flatMap((g) => g.panels)).toHaveLength(35);
  expect(seal.payload.clinicalReviewed).toBe(false);
  expect(seal.payload.groups.some((g) => REHEARSAL_METHOD_IDS.some((x) => x === g.id))).toBe(false);
  expect(seal.payload.groups.some((g) => g.id === 'pv-forward-sff-adult')).toBe(false);
  expect(
    seal.payload.groups.every((g) =>
      g.panels.every(
        (p) =>
          p.signal.evidenceField === p.guidance.key &&
          p.guidance.sources.every((s) => s.locator && s.url.startsWith('https://')),
      ),
    ),
  ).toBe(true);
});
it('missing source and changed calibration fail even if re-sealed', () => {
  const changed = structuredClone(seal);
  const panel = changed.payload.groups[0]?.panels[0];
  if (!panel) throw new Error('Missing fixture');
  panel.guidance.sources = [];
  changed.digest = digestAnalysis(changed.payload);
  expect(() => verifyAnalysis(changed)).toThrow();
});

it('projectAnalysis only accepts current, exact edition, source-backed standalone signals and excludes existing methods', () => {
  const group = seal.payload.groups[0],
    panel = group?.panels[0];
  if (!group || !panel) throw new Error('Missing fixture');
  const make = (status: string, edition: string, rights: string, sourceState: string) => ({
    methods: [
      {
        id: group.id,
        title: group.title,
        population: 'adult',
        route: 'TTE',
        modality: 'Echo',
        technique: group.technique,
        facts: [
          {
            field: panel.guidance.key,
            text: panel.guidance.text,
            evidence: [{ source: 'example', state: sourceState, rights, edition, locator: 'exact locator' }],
          },
        ],
      },
    ],
    draftSignals: [panel.signal],
    inventory: {},
    viewHolds: [],
    bundle: {
      sources: new Map([
        ['example', { status, year: 2025, title: 'Primary source', url: 'https://doi.org/10.1000/example' }],
      ]),
    },
  });
  const source = make('current', '2025', 'not-checked', 'candidate');
  const projected = projectAnalysis(
    source as unknown as Intake,
    source.bundle as unknown as ContentBundle,
    [],
    seal.payload.baseline,
  );
  expect(projected.seal.payload.groups).toHaveLength(1);
  expect(projected.withheld).toEqual([]);
  for (const source of [
    make('superseded', '2025', 'not-checked', 'candidate'),
    make('current', '2024', 'not-checked', 'candidate'),
    make('current', '2025', 'held', 'candidate'),
    make('current', '2025', 'not-checked', 'held'),
  ])
    expect(() =>
      projectAnalysis(
        source as unknown as Intake,
        source.bundle as unknown as ContentBundle,
        [],
        seal.payload.baseline,
      ),
    ).toThrow();
  expect(() =>
    projectAnalysis(
      source as unknown as Intake,
      source.bundle as unknown as ContentBundle,
      [group.id],
      seal.payload.baseline,
    ),
  ).toThrow();
});
