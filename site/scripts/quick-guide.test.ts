// @vitest-environment jsdom
import { webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterEach, expect, test, vi } from 'vitest';
import { guidesFor, type Guide } from '../lib/method-guide';
import { atlasAsset } from '../lib/tte-atlas';

const ui = readFileSync('site/components/QuickGuide.astro', 'utf8').split('---').at(-1) ?? '';
const qs = (selector: string) => {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) throw new Error('Missing fixture ' + selector);
  return el;
};
const click = (s: string) => {
  qs(s).click();
};
const ready = async () => {
  await vi.waitFor(
    () => {
      expect(qs('.mr-caption').hidden).toBe(false);
    },
    { timeout: 4000 },
  );
};
const pop = () => {
  history.replaceState({}, '');
  window.dispatchEvent(new PopStateEvent('popstate'));
};
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  history.replaceState({}, '', '/');
  document.body.replaceChildren();
});

test('one reader keeps the selected trace, layer and origin independent across switches and history', async () => {
  const ms = 'rheumatic-ms-severity-grading',
    ar = 'aortic-regurgitation-severity-grading';
  const rows: Record<string, Guide[]> = {
    pht: guidesFor(ms, 'ms-severity', 'p-pressure-half-time', 'pressure-half-time', '/'),
    grad: guidesFor(ms, 'ms-severity', 'p-mitral-mean-gradient', 'mitral-mean-gradient', '/'),
    pressure: guidesFor(ms, 'ms-severity', 'p-spap', 'spap', '/'),
    width: guidesFor(ar, 'central-jet-ratios', 'p-ar-jet-width-to-lvot-width', 'ar-jet-width-to-lvot-width', '/'),
    area: guidesFor(ar, 'central-jet-ratios', 'p-ar-jet-area-to-lvot-area', 'ar-jet-area-to-lvot-area', '/'),
    neck: guidesFor(ar, 'semiquantitative-grading', 'p-vena-contracta-width', 'vena-contracta-width', '/'),
    plan: guidesFor(ms, 'ms-severity', 'p-mitral-valve-area', 'mitral-valve-area', '/'),
    dt: guidesFor(
      'diastolic-special-populations',
      'af',
      'p-mitral-e-deceleration-time',
      'mitral-e-deceleration-time',
      '/',
    ),
  };
  for (const g of rows.dt ?? []) g.file = 'about:blank';
  rows.options = [...(rows.width ?? []), ...(rows.area ?? [])];
  document.body.innerHTML = ui;
  for (const [key, guides] of Object.entries(rows)) {
    expect(guides.length).toBeGreaterThan(0);
    const item = document.createElement('li');
    const a = document.createElement('a');
    a.id = key;
    a.tabIndex = 0;
    a.textContent = key;
    a.dataset.measureReference = key;
    a.dataset.methodGuides = JSON.stringify(guides);
    item.append(a);
    document.body.append(item);
  }
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  vi.stubGlobal('crypto', webcrypto);
  vi.stubGlobal('scrollTo', vi.fn());
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    fn(1);
    return 1;
  });
  for (const name of ['show', 'showModal', 'close']) {
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value(this: HTMLDialogElement) {
        this.open = name !== 'close';
      },
    });
  }
  vi.spyOn(history, 'back').mockImplementation(pop);
  const fetcher = vi.fn((url: string) =>
    Promise.resolve(new Response(String(atlasAsset(url.slice('/atlas-assets/'.length))))),
  );
  vi.stubGlobal('fetch', fetcher);
  await import('./quick-guide');
  for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
    qs('#pht').dispatchEvent(new MouseEvent('click', { [mod]: true, cancelable: true }));
    expect(document.querySelector('dialog')).toBeNull();
  }
  click('#pht');
  await ready();
  expect(qs('[data-reading]').textContent).toContain('PHT 154 ms');
  expect(qs('[data-define]').dataset.glossaryLink).toBe('pressure-half-time');
  click('[data-page-step=next]');
  expect(qs('[data-reading]').textContent).toContain('8.3 mmHg');
  expect(qs('[data-how]').textContent).not.toContain('PHT');
  expect(qs('[data-page-step=next]').getAttribute('aria-disabled')).toBe('true');
  click('[data-page-step=next]');
  expect(qs('[data-open-method]').getAttribute('href')).toContain('panel=2');
  click('[data-part=acquisition]');
  expect(document.querySelector('[data-page-step]')).toBeNull();
  expect(qs('[data-part=signal]').textContent).toBe('Measurement');
  expect(qs('dialog h2').textContent).toBe('Rheumatic mitral stenosis');
  expect(qs('[data-open-method]').getAttribute('href')).toContain('panel=2');
  click('[data-part=signal]');
  expect(qs('[data-reading]').textContent).toContain('8.3 mmHg');
  click('[data-page-step=previous]');
  expect(qs('[data-reading]').textContent).toContain('PHT 154 ms');
  expect(qs('[data-open-method]').getAttribute('href')).not.toContain('panel=');
  click('[data-part=acquisition]');
  expect(qs('[data-picture] svg').getAttribute('aria-label')).toContain('Mitral inflow');
  expect(qs('[data-open-method]').getAttribute('href')).toContain('part=acquisition');
  click('[data-picture]');
  expect(qs('[data-enlarge]').textContent).toBe('Fit');
  qs('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(qs('[data-enlarge]').textContent).toBe('Enlarge');
  qs('[data-picture]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
  expect(qs('[data-enlarge]').getAttribute('aria-pressed')).toBe('true');
  click('[data-enlarge]');
  click('[data-part=signal]');
  click('#grad');
  await ready();
  expect(qs('[data-reading]').textContent).toContain('8.3 mmHg');
  expect(qs('[data-how]').textContent).not.toContain('PHT');
  expect(qs('#pht').getAttribute('aria-expanded')).toBe('false');
  click('#grad');
  expect(document.activeElement).toBe(qs('#grad'));
  expect(document.querySelector('dialog')).toBeNull();
  click('#pressure');
  await ready();
  expect(qs('[data-check]').textContent).toContain('obstruction');
  for (const tab of ['rap', 'ivc', 'acquisition', 'signal']) click('[data-part=' + tab + ']');
  click('[data-close-reader]');
  history.replaceState({ valviaGuide: 'width' }, '');
  window.dispatchEvent(new PopStateEvent('popstate'));
  await ready();
  expect(qs('[data-picture] svg').getAttribute('aria-label')).toContain('jet and LVOT');
  click('[data-part=signal]');
  expect(qs('[data-reading]').textContent).toContain('50%');
  click('#options');
  await ready();
  click('[data-options] button:last-child');
  await ready();
  expect(qs('[data-reading]').textContent).toContain('25%');
  click('[data-part=acquisition]');
  expect(qs('[data-picture] svg').getAttribute('aria-label')).toContain('PSAX');
  click('#neck');
  await ready();
  expect(qs('[data-switch]').hidden).toBe(true);
  click('#plan');
  await ready();
  click('[data-part=signal]');
  media.matches = true;
  media.dispatchEvent(new Event('change'));
  qs('dialog').dispatchEvent(new Event('cancel', { cancelable: true }));
  expect(document.body.hasAttribute('data-reader-open')).toBe(false);
  click('#dt');
  const frame = qs('iframe') as HTMLIFrameElement;
  const doc = frame.contentDocument;
  if (!doc) throw new Error('Missing frame');
  doc.body.innerHTML =
    '<main><input id="colour"><input id="gate"><input id="measure"><input id="dtE"><section><div><h2>How to measure</h2></div><ol><li>Trace the E downslope</li></ol></section><div class="plot"><svg></svg></div><div class="anatomy"><svg></svg></div><div class="instructions"><div class="dtE"><aside>191 ms</aside></div></div></main>';
  for (const el of doc.querySelectorAll('*'))
    vi.spyOn(el, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
  frame.dispatchEvent(new Event('load'));
  await ready();
  expect(qs('[data-reading]').textContent).toContain('191 ms');
  expect(doc.querySelector('.plot [data-guide-picture]')).not.toBeNull();
  click('[data-part=acquisition]');
  expect(doc.querySelector('.anatomy [data-guide-picture]')).not.toBeNull();
  click('#dt');
  fetcher.mockResolvedValueOnce(new Response('wrong digest'));
  click('#pht');
  await vi.waitFor(() => {
    expect(qs('[data-status]').textContent).toContain('could not be loaded');
  });
  expect(document.querySelector('[data-picture] svg')).toBeNull();
  click('[data-close-reader]');
  // A rapid change must not let late data replace the newer selection.
  click('#pht');
  click('#width');
  await ready();
  expect(qs('[data-picture] svg').getAttribute('aria-label')).toContain('jet and LVOT');
  history.replaceState({}, '');
  click('[data-close-reader]');
  expect(document.activeElement).toBe(qs('#width'));
}, 45000);
