// @vitest-environment jsdom
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { atlasFigures, atlasPayloadDigest } from '../lib/tte-atlas';
import type { MethodTarget } from '../lib/method-targets';
import { fetchFigures, requestedTarget, selectFigures, selectTemplate, templatePicture } from './method-figure';
import { renderFigures } from '../atlas/figures.mjs';

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const width: MethodTarget = {
  code: 'V16',
  parameter: 'ar-jet-width-to-lvot-width',
  id: 'ar-jet-width-lvot',
  label: 'AR jet width / LVOT width',
  slot: 'acquisition',
  view: 1,
  panel: 0,
};
const href = '/valvia/atlas-assets/V16.json';

test('a base-specific Atlas payload is checked before use and accepts optional cancellation', async () => {
  const figures = atlasFigures('V16', '/valvia/');
  const digest = atlasPayloadDigest(figures);
  const controller = new AbortController();
  vi.stubGlobal('crypto', webcrypto);
  const request = vi.fn().mockImplementation(() => Promise.resolve(new Response(JSON.stringify(figures))));
  vi.stubGlobal('fetch', request);
  expect((await fetchFigures(href, 'V16', digest, controller.signal)).entry.code).toBe('V16');
  expect(request).toHaveBeenLastCalledWith(href, { signal: controller.signal });
  expect((await fetchFigures(href, 'V16', digest)).images).toEqual(figures.images);
  expect(request).toHaveBeenLastCalledWith(href);
  request.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'));
  await expect(fetchFigures(href, 'V16', digest, controller.signal)).rejects.toMatchObject({ name: 'AbortError' });
});

test('missing, corrupt or misrouted payloads fail without rendering', async () => {
  const expected = atlasFigures('V16', '/valvia/');
  const digest = atlasPayloadDigest(expected);
  const text = JSON.stringify(expected);
  vi.stubGlobal('crypto', webcrypto);
  const request = vi
    .fn()
    .mockResolvedValueOnce(new Response('Missing', { status: 404 }))
    .mockResolvedValueOnce(new Response(text))
    .mockResolvedValueOnce(new Response(text + ' '))
    .mockResolvedValueOnce(new Response(text))
    .mockResolvedValueOnce(new Response('invalid'));
  vi.stubGlobal('fetch', request);
  await expect(fetchFigures(href, 'V16', digest)).rejects.toThrow('Missing Atlas');
  await expect(fetchFigures(href, 'V16', undefined)).rejects.toThrow('integrity check');
  await expect(fetchFigures(href, 'V16', digest)).rejects.toThrow('integrity mismatch');
  await expect(fetchFigures(href, 'S15', digest)).rejects.toThrow('illustration mismatch');
  await expect(fetchFigures(href, 'V16', createHash('sha256').update('invalid').digest('hex'))).rejects.toThrow();
});

test('only one exact article-local method token may select an alternative', () => {
  const root = document.createElement('article');
  root.dataset.atlasCode = 'V16';
  const query = (s: string) => requestedTarget(root, new URLSearchParams(s));
  expect(query('method=ar-jet-width-lvot')).toBeUndefined();
  root.dataset.methodTargets = JSON.stringify([width, { ...width, id: 'aortic-mean-gradient', code: 'S18' }]);
  expect(query('fromview=01A&method=ar-jet-width-lvot&part=signal')).toEqual(width);
  for (const q of [
    '',
    'method=',
    'method=01A',
    'method=ar-jet-width-lvot&method=other',
    'method=ar-jet-width-lvot&method=ar-jet-width-lvot',
    'method=aortic-mean-gradient',
    'method=AR-JET-WIDTH-LVOT',
    'method=../ar-jet-width-lvot',
    'method=__proto__',
  ])
    expect(query(q), q).toBeUndefined();
});

test('the first selected figure shows jet width rather than the other calipers on frame 01A', () => {
  const { entry, images } = atlasFigures('V16', '/');
  const selected = selectFigures(entry, width);
  expect(entry.art[0]?.frame).toBe(entry.art[1]?.frame);
  expect(entry.compareDefault).toBe(true);
  expect(selected).toMatchObject({ firstView: 1, firstPanel: 0, compareDefault: false });
  const { acquisition } = renderFigures(selected, images, { base: '/' });
  document.body.innerHTML = acquisition;
  expect(document.querySelectorAll('figure')).toHaveLength(1);
  expect(document.querySelector('figure svg')?.getAttribute('aria-label')).toContain('PLAX — jet and LVOT');
  expect(document.querySelector('figure svg')?.getAttribute('aria-label')).not.toContain('vena contracta');
});

test('site, paired signal and default precedence preserve the intended variant', () => {
  const { entry } = atlasFigures('V16', '/');
  const bare: MethodTarget = { id: 'local', parameter: 'example', code: 'V16', label: 'Example', slot: 'signal' };
  expect(selectFigures(entry, { ...bare, view: 2 }).firstPanel).toBe(1);
  expect(selectFigures(entry, { ...bare, view: 2, panel: 0 }).firstPanel).toBe(0);
  expect(selectFigures({ ...entry, firstView: 2 }, bare).firstView).toBe(2);
  expect(selectFigures(atlasFigures('V21', '/').entry, { ...bare, code: 'V21' }).firstView).toBe(1);
  expect(selectFigures(atlasFigures('S23', '/').entry, { ...bare, code: 'S23' }).firstPanel).toBe(1);
  expect(selectFigures(atlasFigures('S15', '/').entry, { ...bare, code: 'S15' }).firstPanel).toBe(0);
  expect(selectFigures(atlasFigures('M03', '/').entry, { ...bare, code: 'M03', slot: 'acquisition' }).firstView).toBe(
    0,
  );
  for (const bad of [{ code: 'S15' }, { view: -1 }, { view: 3 }, { panel: 5 }])
    expect(() => selectFigures(entry, { ...width, ...bad })).toThrow('Unavailable Atlas target');
});

test('template controls select the appropriate tracing and reject absent or non-input IDs', () => {
  document.body.innerHTML =
    '<input name="plot" type="radio" id="peakEA" checked><input name="plot" type="radio" id="dtE"><input type="checkbox" id="measure"><span id="label"></span>';
  const target = { ...width, code: 'M06', template: ['dtE', 'measure'] };
  selectTemplate(document, target);
  expect([...document.querySelectorAll('input:checked')].map((e) => e.id)).toEqual(['dtE', 'measure']);
  selectTemplate(document, width);
  for (const id of ['absent', 'label'])
    expect(() => {
      selectTemplate(document, { ...width, template: [id] });
    }).toThrow('Missing Atlas selection');
});

test('only the visible matching SVG is taken from each specialised layout', () => {
  document.body.innerHTML =
    '<div class="anatomy"><svg id="hidden"></svg><svg id="view"></svg></div>' +
    '<div class="ed"><svg id="m-mode"></svg></div><div class="chart"><svg id="chart"></svg></div>' +
    '<div class="plot"><svg id="doppler"></svg></div><figure><svg id="contour"></svg></figure><svg id="plot"></svg>';
  expect(templatePicture(document, 'M06', 'acquisition')).toBeUndefined();
  for (const svg of document.querySelectorAll('svg:not(#hidden)'))
    Object.defineProperty(svg, 'getClientRects', { value: () => [new DOMRect()] });
  const cases: [string, MethodTarget['slot'], string][] = [
    ['M01', 'acquisition', 'view'],
    ['M08', 'acquisition', 'view'],
    ['M09', 'acquisition', 'view'],
    ['M05', 'signal', 'chart'],
    ['M05', 'acquisition', 'm-mode'],
    ['M06', 'signal', 'doppler'],
    ['M06', 'acquisition', 'view'],
    ['M10', 'acquisition', 'contour'],
    ['S13', 'signal', 'plot'],
    ['S13', 'acquisition', 'view'],
  ];
  for (const [code, slot, id] of cases) expect(templatePicture(document, code, slot)?.id, code + ' ' + slot).toBe(id);
});
