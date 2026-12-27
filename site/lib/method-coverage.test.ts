import { expect, it, vi } from 'vitest';
import { methodBindings } from './method-bindings';
import { methodOccurrences, methodsForOccurrence } from './method-coverage';
import { targetFor } from './method-targets';

const origins = (topic: string, parameter: string, block?: string) =>
  methodOccurrences()
    .filter((o) => o.topic === topic && o.parameter === parameter && (!block || o.block === block))
    .map((o) => o.codes);

it('makes an explicit decision at every rendered Reference occurrence including repeat rows', () => {
  const rows = methodOccurrences();
  const keys = new Set(rows.map((r) => r.key));
  expect(keys.size).toBe(rows.length);
  expect(rows.filter((r) => r.status === 'review').map((r) => r.key)).toEqual([]);
  const stale = Object.entries(methodBindings)
    .flatMap(([block, binding]) => Object.keys(binding.routes).map((a) => block + '/' + a))
    .filter((key) => !keys.has(key));
  expect(stale).toEqual([]);
  const linked = rows.filter((r) => r.codes.length > 0);
  expect(linked.length).toBeGreaterThan(500);
  for (const r of linked) {
    expect(r.labelled).toBe(true);
    expect(r.modalities).toEqual(['Echo']);
    expect(r.techniques).not.toContain('TEE');
    expect(methodsForOccurrence(r.topic, r.block, r.anchor)).toEqual(r.codes);
    expect(new Set(r.codes).size).toBe(r.codes.length);
    for (const c of r.codes) expect(targetFor(c, r.parameter, r.topic)?.parameter).toBe(r.parameter);
  }
  expect(methodsForOccurrence('rheumatic-ms-severity-grading', 'wrong-block', 'p-pressure-half-time')).toEqual([]);
  expect(methodsForOccurrence('unrecognised', 'test', 'new-param')).toEqual([]);
}, 30_000);

it('pairs acquisition instructions with the selected Doppler plate when the method combines signals', () => {
  const inflow = targetFor('D06', 'e-over-e-prime-average');
  expect(inflow?.view ?? 0).toBe(0);
  expect(inflow?.acquire?.[0] ?? 0).toBe(0);
  for (const parameter of ['e-prime-average', 'e-over-e-prime-septal', 'e-over-e-prime-lateral']) {
    const tissue = targetFor('D06', parameter);
    expect(tissue?.view).toBe(parameter.endsWith('lateral') ? 2 : 1);
    expect(tissue?.acquire?.[0]).toBe(1);
  }
  for (const parameter of ['aortic-valve-area', 'aortic-valve-area-index', 'av-velocity-ratio']) {
    const aorticJet = targetFor('F02', parameter);
    expect(aorticJet?.view).toBe(2);
    expect(aorticJet?.acquire?.[0]).toBe(1);
  }
});

it('keeps pressure half-time specific to the valve and opens the correct graded measurements', () => {
  expect(origins('rheumatic-ms-severity-grading', 'pressure-half-time')).toEqual([['S15']]);
  expect(origins('rheumatic-ms-severity-grading', 'mitral-mean-gradient')).toEqual([['S15'], ['S15']]);
  expect(origins('rheumatic-ms-severity-grading', 'spap')).toEqual([['R09']]);
  expect(origins('aortic-regurgitation-severity-grading', 'pressure-half-time')).toEqual([['S23'], ['S23']]);
  expect(origins('aortic-regurgitation-severity-grading', 'ar-jet-width-to-lvot-width')).toEqual([['V16'], ['V16']]);
  expect(origins('pulmonary-regurgitation-grading', 'pressure-half-time')).toEqual([['V10']]);
  for (const topic of [
    'tricuspid-stenosis-grading',
    'prosthetic-mitral-valve-obstruction-grading',
    'prosthetic-aortic-valve-regurgitation-grading',
  ]) {
    expect(origins(topic, 'pressure-half-time')).toEqual([[]]);
  }
});

it('distinguishes deceleration times, native and prosthetic gradients, PW and tissue Doppler', () => {
  const special = 'diastolic-special-populations';
  expect(origins(special, 'mitral-e-deceleration-time', 'af')).toEqual([['M06']]);
  expect(origins(special, 'pulmonary-vein-d-deceleration-time', 'af')).toEqual([['D02']]);
  expect(origins(special, 'ivrt', 'af')).toEqual([['S09']]);
  expect(origins(special, 'ivrt', 'mac')).toEqual([['S09'], ['S09']]);
  expect(origins('rv-systolic-function', 'rv-mpi')).toEqual([['R08'], ['S10']]);
  expect(origins('rv-systolic-function', 'tricuspid-annular-s-prime', 'abnormality-thresholds')).toEqual([['M19'], []]);
  expect(origins('prosthetic-aortic-valve-obstruction-grading', 'av-peak-velocity')).toEqual([['S18']]);
  expect(origins('prosthetic-mitral-valve-obstruction-grading', 'mitral-mean-gradient')).toEqual([['S19']]);
  expect(origins('prosthetic-mitral-valve-obstruction-grading', 'prosthetic-mitral-vti-ratio')).toEqual([['F06']]);
});

it('leaves incompatible modalities, acquisition methods and age groups without speculative links', () => {
  expect(origins('ctrcd-definitions', 'lvef', 'children-lv-function')).toEqual([[]]);
  expect(origins('ctrcd-definitions', 'lv-gls', 'children-lv-function')).toEqual([['P16']]);
  expect(origins('lv-wall-thickness-mass-and-geometry', 'lv-mass', 'two-d-method')).toEqual([[]]);
  expect(origins('after-mitral-teer', 'regurgitant-volume')).toEqual([[]]);
  expect(origins('after-mitral-teer', 'regurgitant-fraction')).toEqual([['V27']]);
  expect(
    origins('aortic-regurgitation-severity-grading', 'regurgitant-fraction', 'esc-severe-ar-quantitative'),
  ).toEqual([['V25'], []]);
  expect(origins('atrial-septal-defect', 'atrial-septal-rim')).toEqual([['C10'], ['C10'], [], []]);
  expect(origins('exercise-echo-in-valvular-disease', 'mitral-mean-gradient')).toEqual([['X05'], [], []]);
  expect(origins('tr-severity-grading', 'regurgitant-volume', 'quantitative-grading')).toEqual([['V02']]);
  expect(origins('primary-mr-severity-grading', 'regurgitant-volume', 'quantitative-grading')).toEqual([
    ['V01', 'V23'],
  ]);
  expect(origins('neonatal-targeted-echocardiography', 'pda-right-to-left-flow')).toEqual([[]]);
});

it('never returns public methods for the private profiles, even after warming the cache', () => {
  methodOccurrences();
  try {
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '1');
    expect(methodOccurrences()).toEqual([]);
    expect(methodsForOccurrence('rheumatic-ms-severity-grading', 'ms-severity', 'p-pressure-half-time')).toEqual([]);
  } finally {
    vi.unstubAllEnvs();
  }
});
