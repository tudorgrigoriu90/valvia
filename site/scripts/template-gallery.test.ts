// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest';
import type { MethodTarget } from '../lib/method-targets';
import { atlasAsset } from '../lib/tte-atlas';
import { selectTemplate } from './method-figure';
import { mountTemplateGallery, readerTemplateGallery } from './template-gallery';

const next = '[data-page-step="next"]';
const previous = '[data-page-step="previous"]';
afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

// Exercise the approved controls without parsing the underlying megabytes of paint and texture.
function layout(code: string, template: string[], parameter = '', slot: MethodTarget['slot'] = 'acquisition') {
  document.body.innerHTML = '<div data-picture-wrap><div data-picture><iframe></iframe></div></div>';
  const picture = document.querySelector<HTMLElement>('[data-picture]');
  const frame = document.querySelector('iframe');
  const doc = frame?.contentDocument;
  if (!picture || !frame || !doc) throw new Error('Missing fixture');
  const markup =
    String(atlasAsset(code + '.html'))
      .split('<main')[1]
      ?.split('</main>')[0] ?? '';
  doc.body.innerHTML = '<main' + markup.replace(/(<svg\b[^>]*>)[\s\S]*?<\/svg>/g, '$1</svg>') + '</main>';
  for (const el of doc.querySelectorAll('svg,h2,dd,li'))
    vi.spyOn(el, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
  const target: MethodTarget = { code, template, parameter, slot, id: code, label: code };
  selectTemplate(doc, target);
  const abort = new AbortController();
  const update = vi.fn();
  const reader = () => readerTemplateGallery(frame, picture, target, abort.signal, update);
  const atlas = (index?: number) => {
    mountTemplateGallery(doc, code, slot, index, update, target);
  };
  const click = (selector: string, compact = false, i = 0) => {
    const b = (compact ? document : doc).querySelectorAll<HTMLElement>(selector)[i];
    if (!b) throw new Error('Missing ' + selector);
    b.click();
  };
  return { doc, frame, abort, update, reader, atlas, click };
}

test('the inflow reader honors the direct target then resets the actual drawing and measurement on each switch', () => {
  const { doc, frame, abort, update, reader, click } = layout(
    'M06',
    ['measure', 'dtE'],
    'mitral-e-deceleration-time',
    'signal',
  );
  const show = reader();
  show('signal');
  expect(update).toHaveBeenLastCalledWith(
    expect.objectContaining({ index: 2, alternate: false, reading: expect.stringContaining('191 ms') as unknown }),
  );
  click(next, true);
  expect(update).toHaveBeenLastCalledWith(
    expect.objectContaining({ index: 3, alternate: true, reading: expect.stringContaining('146 ms') as unknown }),
  );
  expect(document.querySelector(next)?.getAttribute('aria-disabled')).toBe('true');
  click(next, true);
  expect(doc.querySelector('#durA:checked')).not.toBeNull();
  show('acquisition');
  click(next, true);
  expect(doc.querySelector('.detail [data-guide-picture]')).not.toBeNull();
  show('signal');
  expect(doc.querySelector('#peakEA:checked')).not.toBeNull();
  expect(document.querySelector(previous)?.getAttribute('aria-disabled')).toBe('true');
  expect(update).toHaveBeenLastCalledWith(expect.objectContaining({ index: 0, alternate: true }));
  show('acquisition');
  expect(doc.querySelector('.anatomy [data-guide-picture]')).not.toBeNull();
  expect(document.querySelector('.ig-caption')?.textContent).toContain('1 / 2');
  expect(frame.contentDocument).toBe(doc);
  abort.abort();
  expect(document.querySelector('.ig-track')).toBeNull();
});

test('native signal controls and arrows keep M06 overlays and pan region intact', () => {
  const { doc, update, atlas, click } = layout('M06', ['measure', 'dtE'], 'mitral-e-deceleration-time', 'signal');
  atlas(1);
  expect(doc.querySelector('.plot [data-template-scroll] svg')).not.toBeNull();
  expect(doc.querySelector('#ratio:checked')).not.toBeNull();
  click(next);
  expect(update).toHaveBeenLastCalledWith(2, 'E-wave deceleration time', false, 'signal');
  click('[data-jump-part=signal]');
  expect(doc.querySelector('#peakEA:checked')).not.toBeNull();
  expect(doc.querySelector('.ig-caption')?.textContent).toContain('1 / 4');
  expect(doc.activeElement?.textContent).toContain('The signal');
});

test('TAPSE switches end phase without carrying a false second frame into the recording', () => {
  const { doc, reader, click } = layout('M05', ['ed', 'line', 'measurement'], 'tapse', 'signal');
  const show = reader();
  show('acquisition');
  click(next, true);
  expect(doc.querySelector('.anatomy .es [data-guide-picture]')).not.toBeNull();
  show('signal');
  expect(document.querySelector(next)).toBeNull();
  expect(doc.querySelector('.chart [data-guide-picture]')).not.toBeNull();
  show('acquisition');
  expect(doc.querySelector('.anatomy .ed [data-guide-picture]')).not.toBeNull();
});

test('the biplane reader hands off the second camera in each phase and both columns remain synchronised', () => {
  const first = layout('M10', ['ed', 'whole', 'measure'], 'lvef');
  first.reader()('acquisition');
  for (let i = 1; i <= 3; i++) first.click(next, true);
  expect(first.update).toHaveBeenLastCalledWith(expect.objectContaining({ index: 3, alternate: false }));
  const { doc, atlas, update, click } = layout('M10', ['ed', 'whole', 'measure'], 'lv-edv');
  atlas(3);
  expect(doc.querySelectorAll('.ig-track')).toHaveLength(2);
  expect(doc.querySelector('.ig-track:last-child .for-es [data-template-active]')).not.toBeNull();
  expect(update).toHaveBeenLastCalledWith(3, 'End-systole', true, 'acquisition');
  click(previous, false, 1);
  expect(update).toHaveBeenLastCalledWith(1, 'End-diastole', false, 'acquisition');
  click(previous, false, 1);
  expect(doc.querySelector('#ed:checked')).not.toBeNull();
  expect([...doc.querySelectorAll('.ig-caption')].every((el) => el.textContent.includes('End-diastole'))).toBe(true);
});

test.each(['M01', 'M08', 'M09'])(
  '%s keeps the selected linear measurement when switching PLAX illustrations',
  (code) => {
    const { doc, reader, update, click } = layout(code, ['centred', 'measure', 'edd']);
    reader()('acquisition');
    click(next, true);
    expect(doc.querySelector('#edd:checked')).not.toBeNull();
    expect(doc.querySelector('#teaching:checked')).not.toBeNull();
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ how: expect.stringContaining('For teaching only.') as unknown, alternate: false }),
    );
  },
);

test('GLS uses the native view selector for both the acquisition and the curves', () => {
  const { doc, atlas, update, click } = layout('S13', [], 'lv-gls');
  const controls = [...doc.querySelectorAll<HTMLElement>('.picker [data-view]')];
  for (const el of controls)
    el.addEventListener('click', () => {
      for (const b of controls) b.setAttribute('aria-pressed', String(b === el));
    });
  atlas(99);
  expect(controls[0]?.getAttribute('aria-pressed')).toBe('true');
  click('#workspace ' + next);
  expect(update).toHaveBeenLastCalledWith(1, 'A2C', false, 'signal');
  click('.picker [data-view="2"]');
  expect(update).toHaveBeenLastCalledWith(2, 'A3C', false, 'acquisition');
  doc.getElementById('segmentpick')?.dispatchEvent(new Event('change'));
  expect(update).toHaveBeenLastCalledWith(2, 'A3C', false, 'signal');
  expect([...doc.querySelectorAll('.ig-caption')].map((e) => e.textContent)).toEqual(['A3C3 / 3', 'A3C3 / 3']);
  click('[data-jump-part=acquisition]');
  expect(update).toHaveBeenLastCalledWith(0, 'A4C', false, 'acquisition');
  expect([...doc.querySelectorAll('.ig-caption')].map((e) => e.textContent)).toEqual(['A4C1 / 3', 'A4C1 / 3']);
});

test('acquisition handoffs restore the exact TAPSE phase or mitral sample detail', () => {
  const pulse = layout('M06', ['measure', 'dtE']);
  pulse.atlas(1);
  expect(pulse.doc.querySelector('.detail [data-template-active]')).not.toBeNull();
  expect(pulse.doc.querySelector('#dtE:checked')).not.toBeNull();
  const tapse = layout('M05', ['line', 'ed', 'measurement']);
  tapse.atlas(1);
  expect(tapse.doc.querySelector('.anatomy .es [data-template-active]')).not.toBeNull();
  expect(tapse.doc.querySelector('#es:checked')).not.toBeNull();
  tapse.click('[data-jump-part=signal]');
  expect(tapse.update).toHaveBeenLastCalledWith(0, '', false, 'signal');
  tapse.click('[data-jump-part=acquisition]');
  expect(tapse.doc.querySelector('#ed:checked')).not.toBeNull();
});

test('native PLAX changes preserve the plane and flag differences from the table target', () => {
  const { doc, atlas, update, click } = layout('M01', ['centred', 'measure', 'edd']);
  atlas(1);
  expect(doc.querySelector('#teaching:checked')).not.toBeNull();
  click('#ivs');
  expect(update).toHaveBeenLastCalledWith(1, 'IVSd', true, 'acquisition');
  click('#edd');
  expect(update).toHaveBeenLastCalledWith(1, 'LVEDD', false, 'acquisition');
});

test('an incomplete template leaves existing comparison content in place without unusable navigation', () => {
  const { doc } = layout('M10', ['ed', 'whole', 'measure']);
  doc.querySelector('.panel .for-es figure')?.remove();
  mountTemplateGallery(doc, 'M10', 'acquisition', 0);
  expect(doc.querySelectorAll('.panel .pair figure')).toHaveLength(3);
  expect(doc.querySelector('.ig-track')).toBeNull();
  const signal = layout('M06', ['measure', 'dtE']);
  signal.doc.querySelector('.plot svg')?.remove();
  signal.atlas();
  expect(signal.doc.querySelector('.ig-track')).toBeNull();
  expect(() => {
    signal.reader()('signal');
  }).toThrow('Missing specialised picture');
});
