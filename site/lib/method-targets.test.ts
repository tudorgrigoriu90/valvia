import { beforeAll, expect, test, vi } from 'vitest';
import { methodTargets, targetFor } from './method-targets';
import { atlasAsset, atlasEntry, atlasIndex } from './tte-atlas';

beforeAll(() => {
  methodTargets();
}, 45_000);

test('every Atlas method and its declared parameters resolve to unique, specific destinations', () => {
  const targets = methodTargets();
  const ids = new Set<string>();
  const bindings = new Set<string>();
  for (const t of targets) {
    expect(t.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(t.label.trim().length, t.id).toBeGreaterThan(0);
    expect(ids.has(t.id), t.id).toBe(false);
    ids.add(t.id);
    const key = [t.code, t.parameter, t.topic ?? ''].join('/');
    expect(bindings.has(key), key).toBe(false);
    bindings.add(key);
    expect(targetFor(t.code, t.parameter, t.topic), t.id).toBe(t);
  }
  for (const row of atlasIndex()) {
    const article = targets.filter((t) => t.code === row.code);
    expect(article.length, row.code).toBeGreaterThan(0);
    for (const p of row.params)
      expect(
        article.some((t) => t.parameter === p),
        row.code + '/' + p,
      ).toBe(true);
  }
  expect(targetFor('S15', 'mitral-e-deceleration-time')).toBeUndefined();
  expect(targetFor('unknown', 'pressure-half-time')).toBeUndefined();
  expect(targetFor('V27', 'vena-contracta-width')).toBeUndefined();
  expect(targetFor('V27', 'vena-contracta-width', 'after-tricuspid-teer')?.view).toBe(1);
  expect(targetFor('V27', 'vena-contracta-width', 'after-mitral-teer')?.view).toBe(0);
  expect(targetFor('V27', 'regurgitant-fraction', 'after-tricuspid-teer')).toBeUndefined();
});

test('targeted controls, views, traces and instruction lines exist in the sealed edition', () => {
  for (const row of atlasIndex()) {
    const entry = atlasEntry(row.code);
    const template = entry.template ? String(atlasAsset(row.code + '.html')) : '';
    for (const item of methodTargets().filter((t) => t.code === row.code)) {
      if (template) {
        expect(item.template, item.id).toBeDefined();
        for (const id of item.template ?? [])
          expect(template.includes('id="' + id + '"'), item.id + ' ' + id).toBe(true);
      } else {
        expect(item.template, item.id).toBeUndefined();
        expect(entry.art[item.view ?? entry.firstView ?? 0]?.title, item.id).toBeTruthy();
        if (item.slot === 'signal' || item.panel !== undefined) {
          const idx = item.panel ?? -1;
          const panel = entry.panels[idx] as { plot: number; panel: number };
          expect(panel, item.id).toBeDefined();
          const plot = entry.signals?.[panel.plot] as { panels: { title: string }[] };
          expect(plot.panels[panel.panel]?.title, item.id).toBeTruthy();
        }
      }
      for (const field of ['acquire', 'measure', 'checks'] as const) {
        for (const i of item[field] ?? []) expect(entry[field][i], item.id + ' ' + field).toBeTruthy();
      }
      if (item.suppressFormula) expect(entry.formula, item.id).toBeTruthy();
    }
  }
});

test('the chosen clinical context and measured quantity identify the correct illustration', () => {
  const ms = targetFor('S15', 'pressure-half-time');
  expect(ms).toMatchObject({ id: 'mitral-pressure-half-time', slot: 'signal', panel: 0, measure: [1, 2] });
  expect(targetFor('S15', 'mitral-mean-gradient')).toMatchObject({ slot: 'signal', panel: 1, measure: [0] });
  expect(targetFor('S23', 'pressure-half-time')).toMatchObject({ id: 'ar-pressure-half-time', panel: 1 });
  expect(targetFor('V10', 'pressure-half-time')).toMatchObject({ id: 'pr-pressure-half-time', panel: 1 });
  expect(methodTargets().filter((t) => t.parameter === 'pressure-half-time')).toHaveLength(3);
  expect(targetFor('V15', 'mitral-valve-area')).toMatchObject({ slot: 'acquisition', view: 0 });
  expect(targetFor('R09', 'spap')).toMatchObject({ slot: 'signal', panel: 0, measure: [0, 1, 2] });
  expect(targetFor('R09', 'rap')).toMatchObject({ slot: 'signal', panel: 1, view: 4 });
  expect(targetFor('M06', 'mitral-e-deceleration-time')?.template).toEqual(['colour', 'gate', 'measure', 'dtE']);
  expect(targetFor('S09', 'ivrt')).toMatchObject({ slot: 'signal', panel: 0 });
  expect(targetFor('D04', 'mitral-e-acceleration-rate')).toMatchObject({ slot: 'signal', panel: 0 });
  expect(targetFor('D02', 'pulmonary-vein-d-deceleration-time')).toMatchObject({ panel: 0, suppressFormula: true });
  expect(targetFor('V16', 'vena-contracta-width')).toMatchObject({
    slot: 'acquisition',
    view: 0,
    measure: [0],
    suppressFormula: true,
  });
  expect(targetFor('V16', 'ar-jet-width-to-lvot-width')).toMatchObject({
    slot: 'acquisition',
    view: 1,
    panel: 0,
    measure: [1],
  });
  expect(targetFor('V16', 'ar-jet-area-to-lvot-area')).toMatchObject({
    slot: 'signal',
    view: 2,
    panel: 1,
    measure: [2],
  });
  expect(targetFor('V19', 'pr-jet-width-percent-annulus')).toMatchObject({ view: 1, panel: 1 });
  expect(targetFor('V19', 'pr-jet-width-to-annulus')).toMatchObject({ view: 0, panel: 0 });
  expect(targetFor('P16', 'lv-gls')).toMatchObject({ slot: 'acquisition', view: 2, acquire: [1, 2] });
  expect(targetFor('M07', 'e-prime-lateral')).toMatchObject({ view: 1, panel: 1 });
  expect(targetFor('M07', 'e-prime-septal')).toMatchObject({ view: 0, panel: 0 });
  expect(targetFor('S18', 'aortic-mean-gradient')).toMatchObject({ panel: 1 });
  expect(targetFor('S18', 'prosthetic-acceleration-time')).toMatchObject({ panel: 0 });
});

test('private and rehearsal profiles never expose a cached public registry', () => {
  expect(methodTargets().length).toBeGreaterThan(0);
  try {
    for (const flag of [
      'VALVIA_ATLAS_PRIVATE_PREVIEW',
      'VALVIA_DRAFT_RELEASE_REHEARSAL',
      'VALVIA_DRAFT_RELEASE_CANDIDATE',
    ]) {
      vi.stubEnv(flag, '1');
      expect(methodTargets()).toEqual([]);
      expect(targetFor('V16', 'vena-contracta-width')).toBeUndefined();
      vi.unstubAllEnvs();
    }
  } finally {
    vi.unstubAllEnvs();
  }
});
