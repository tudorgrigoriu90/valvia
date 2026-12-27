import { createHash } from 'node:crypto';
import { afterEach, beforeAll, expect, test, vi } from 'vitest';
import { contextNote, contextualArticles, guidesFor, returnRows } from './method-guide';
import { methodOccurrences } from './method-coverage';
import { atlasAsset, atlasIndex } from './tte-atlas';

const ms = 'rheumatic-ms-severity-grading';
const ar = 'aortic-regurgitation-severity-grading';
const special = 'diastolic-special-populations';
const base = '/valvia/pr-preview/73/';
const one = (topic: string, block: string, parameter: string, prefix = base) => {
  const guides = guidesFor(topic, block, 'p-' + parameter, parameter, prefix);
  const [guide] = guides;
  if (!guide || guides.length !== 1) throw new Error('Expected one method for ' + parameter);
  return guide;
};

beforeAll(() => {
  methodOccurrences();
}, 45_000);
afterEach(() => {
  vi.unstubAllEnvs();
});

test('each mapped reference occurrence links to the right method and back to the exact row', () => {
  const rows = methodOccurrences();
  const reverse = new Map(atlasIndex().map(({ code }) => [code, returnRows(code)]));
  let links = 0;
  for (const row of rows) {
    const linksHere = guidesFor(row.topic, row.block, row.anchor, row.parameter, base);
    expect(
      linksHere.map((g) => g.target.code),
      row.key,
    ).toEqual(row.codes);
    for (const g of linksHere) {
      links++;
      const parsed = new URL(g.url, 'https://valvia.invalid');
      expect(parsed.pathname.startsWith(base + 'measurement-atlas/'), row.key).toBe(true);
      expect(parsed.searchParams.get('method')).toBe(g.target.id);
      expect(parsed.searchParams.get('from')).toBe(row.key);
      expect(g.target.parameter).toBe(row.parameter);
      expect(g.glossary).toBe(base + 'reference-and-methodology/abbreviations-and-glossary/#g-' + row.parameter);
      const entry = reverse.get(g.target.code)?.filter((r) => r.key === row.key);
      expect(entry, row.key).toHaveLength(1);
      expect(entry?.[0]?.href).toBe('/' + row.path.split('/').filter(Boolean).join('/') + '/#' + row.anchor);
      expect(entry?.[0]?.id).toBe(g.target.id);
      expect(entry?.[0]?.context).toBe(g.context);
      expect(entry?.[0]?.label).toContain(row.label);
      expect(g.file).toBe(base + 'atlas-assets/' + g.target.code + (g.target.template ? '.html' : '.json'));
      expect(g.target.template ? g.digest === '' : /^[a-f0-9]{64}$/.test(g.digest)).toBe(true);
      if (g.target.suppressFormula) expect(g.formula).toBe('');
    }
  }
  expect(links).toBeGreaterThan(500);
  expect([...reverse.values()].reduce((acc, r) => acc + r.length, 0)).toBe(links);
}, 45_000);

test('the source and destination remain independent when two methods share a signal', () => {
  const pht = one(ms, 'ms-severity', 'pressure-half-time');
  const gradient = one(ms, 'ms-severity', 'mitral-mean-gradient');
  expect(pht.file).toBe(gradient.file);
  expect(pht.url).not.toBe(gradient.url);
  expect(pht.type).toContain('A4C');
  expect(pht.measure).toContain('mid-diastolic');
  expect(pht.measure).toContain('220');
  expect(pht.check).toContain('PHT');
  expect(pht.synonyms).toContain('P1/2');
  expect(gradient.measure).toContain('mean gradient');
  expect(gradient.measure).not.toContain('PHT');
  expect(gradient.check).toContain('Tachycardia');
  const spap = one(ms, 'ms-severity', 'spap');
  expect(spap.formula).toContain('RAP');
  expect(spap.check).toContain('obstruction');
  expect(spap.companion).toMatchObject({ code: 'R09', parameter: 'rap', view: 4, panel: 1 });
  expect(gradient.companion).toBeUndefined();
  expect(one(ar, 'semiquantitative-grading', 'pressure-half-time').target.code).toBe('S23');
});

test('central jet width, area, and vena contracta select distinct illustrations and guidance', () => {
  const width = one(ar, 'central-jet-ratios', 'ar-jet-width-to-lvot-width');
  const area = one(ar, 'central-jet-ratios', 'ar-jet-area-to-lvot-area');
  const neck = one(ar, 'semiquantitative-grading', 'vena-contracta-width');
  expect(width.type).toContain('PLAX');
  expect(width.measure).toContain('jet width');
  expect(width.target).toMatchObject({ view: 1, panel: 0, slot: 'acquisition' });
  expect(area.type).toContain('PSAX');
  expect(area.measure).toContain('areas');
  expect(area.target).toMatchObject({ view: 2, panel: 1, slot: 'signal' });
  expect(neck.measure).toContain('neck');
  expect(neck.formula).toBe('');
  expect(neck.target).toMatchObject({ view: 0, slot: 'acquisition' });
});

test('special population qualifiers remain visible without applying unrelated guidance', () => {
  const dt = one(special, 'af', 'mitral-e-deceleration-time');
  expect(dt.file).toBe(base + 'atlas-assets/M06.html');
  expect(dt.target.template).toContain('dtE');
  expect(dt.context).toContain('depressed LVEF');
  expect(one(special, 'af', 'ivrt').context).toContain('Sinus rhythm');
  expect(one(special, 'af', 'pulmonary-vein-d-deceleration-time').formula).toBe('');
  expect(contextNote('af', 'D06')).toContain('beat selection');
  expect(contextNote('af', 'D04')).toBe('');
  expect(contextNote('mac', 'S09')).toBe('');
});

test('the payload digest follows the generated base-prefixed JSON, including after a cache hit', () => {
  const digests = new Set<string>();
  for (const prefix of ['/', base, '/']) {
    const pht = one(ms, 'ms-severity', 'pressure-half-time', prefix);
    const asset = atlasAsset('S15.json', prefix);
    expect(pht.file).toBe(prefix + 'atlas-assets/S15.json');
    expect(pht.digest).toBe(createHash('sha256').update(asset).digest('hex'));
    digests.add(pht.digest);
  }
  expect(digests.size).toBe(2);
});

test('unknown and excluded rows do not inherit generic article links', () => {
  // Both parameters are valid on S15, but only one belongs to this reference occurrence.
  expect(guidesFor(ms, 'ms-severity', 'p-pressure-half-time', 'mitral-mean-gradient', base)).toEqual([]);
  expect(guidesFor(ms, 'unknown-block', 'p-pressure-half-time', 'pressure-half-time', base)).toEqual([]);
  expect(guidesFor('ctrcd-definitions', 'children-lv-function', 'p-lvef', 'lvef', base)).toEqual([]);
  expect(returnRows('unknown')).toEqual([]);
  expect(contextualArticles('absent-topic')).toEqual([]);
  const context = contextualArticles('key-formulas').map((r) => r.code);
  expect(new Set(context).size).toBe(context.length);
  expect(context).toContain('F01');
  expect(contextualArticles('ctrcd-definitions').map((r) => r.code)).not.toContain('L04');
});

test('private profiles do not return public guide or reverse-link data after warming caches', () => {
  one(ms, 'ms-severity', 'pressure-half-time');
  vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '1');
  expect(guidesFor(ms, 'ms-severity', 'p-pressure-half-time', 'pressure-half-time', base)).toEqual([]);
  expect(returnRows('S15')).toEqual([]);
  expect(contextualArticles('ctrcd-definitions')).toEqual([]);
});
