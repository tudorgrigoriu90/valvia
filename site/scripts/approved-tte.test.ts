// @vitest-environment jsdom
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, expect, test, vi } from 'vitest';
import { atlasEntry, atlasFigures, atlasIndex } from '../lib/tte-atlas';
import { mountFigures } from '../atlas/figures.mjs';

afterEach(() => {
  document.body.replaceChildren();
  history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function start(query: string, data: unknown, status = 200, approved: unknown = data) {
  history.replaceState(null, '', '/measurement-atlas/mitral-lvot-vti/' + query);
  document.body.innerHTML =
    '<main data-atlas-code="V08"><section data-acquisition data-payload="/atlas-assets/V08.json">Static image</section><section data-signal></section></main>';
  const slot = document.querySelector<HTMLElement>('[data-payload]');
  if (!slot) throw new Error('Missing fixture');
  slot.dataset.payloadSha = createHash('sha256').update(JSON.stringify(approved)).digest('hex');
  vi.stubGlobal('crypto', webcrypto);
  const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify(data), { status }));
  vi.stubGlobal('fetch', fetcher);
  await import('./approved-tte');
  expect(fetcher).toHaveBeenCalledWith('/atlas-assets/V08.json');
}

test.each([
  ['?fromview=10B', 2, 1],
  ['?fromview=unknown', 0, 0],
  ['?fromview=09D&fromview=10B', 0, 0],
  ['', 0, 0],
] as const)('Echo by View selects only an unambiguous supported start %s', async (query, view, panel) => {
  await start(query, atlasFigures('V08', '/'));
  const selection = (key: string) =>
    document.querySelector<HTMLElement>('[data-vf="' + key + '"][aria-pressed=true]')?.dataset.option;
  await vi.waitFor(() => {
    expect(selection('view')).toBe(String(view));
  });
  expect(selection('panel')).toBe(String(panel));
});

test.each([404, 200])('a missing or mismatched payload preserves the initial graphic (%i)', async (status) => {
  await start('', { entry: { code: 'F06' } }, status);
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain('Showing the initial illustration');
  });
  expect(document.body.textContent).toContain('Static image');
  expect(document.querySelector('[data-vf-active]')).toBeNull();
});

test('other pages do not attempt to load an illustration', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await import('./approved-tte');
  expect(fetcher).not.toHaveBeenCalled();
});

test('special layouts resize and follow only local targets without rerunning observers', async () => {
  document.body.innerHTML = '<main data-atlas-code="M06"><iframe title="Mitral pulse wave"></iframe></main>';
  const frame = document.querySelector('iframe');
  if (!frame?.contentDocument) throw new Error('Missing layout frame');
  const child = frame.contentDocument;
  child.body.innerHTML =
    '<main><a href="#detail">Details</a><button type="button">Other</button><details id="detail"></details></main>';
  const observe = vi.fn();
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe = observe;
      disconnect = vi.fn();
    },
  );
  const scroll = vi.fn();
  vi.stubGlobal('scrollBy', scroll);
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    fn(0);
  });
  await import('./approved-tte');
  frame.dispatchEvent(new Event('load'));
  expect(observe).toHaveBeenCalledTimes(1);
  expect(frame.height).toBe('40');
  const button = child.querySelector('button');
  const link = child.querySelector('a');
  if (!button || !link) throw new Error('Missing detail controls');
  button.click();
  expect(scroll).not.toHaveBeenCalled();
  link.click();
  expect(child.querySelector('details')?.open).toBe(true);
  expect(scroll).toHaveBeenCalledTimes(1);
});

test('a same-code payload with altered review bytes cannot replace the original figure', async () => {
  const data = atlasFigures('V08', '/');
  const changed = structuredClone(data);
  const first = changed.entry.art[0];
  if (!first) throw new Error('Missing fixture figure');
  first.title = 'Altered title';
  await start('', changed, 200, data);
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain('Showing the initial illustration');
  });
  expect(document.body.textContent).toContain('Static image');
  expect(document.body.textContent).not.toContain('Altered title');
});

test('unexpected active SVG markup fails closed even when a payload digest matches', async () => {
  const data = atlasFigures('V08', '/');
  const first = data.entry.art[0];
  if (!first) throw new Error('Missing fixture figure');
  Object.assign(first, { base: '<svg><script>alert(1)</script></svg>' });
  await start('', data);
  await vi.waitFor(() => {
    expect(document.body.textContent).toContain('Showing the initial illustration');
  });
  expect(document.body.textContent).toContain('Static image');
  expect(document.querySelector('[data-acquisition] script')).toBeNull();
});

// The immutable clinical payloads need to survive the strict dynamic rendering boundary.
test('all approved non-template entries retain every initial figure through the checked DOM renderer', () => {
  let count = 0;
  for (const row of atlasIndex()) {
    if (atlasEntry(row.code, '/').template) continue;
    const { entry, images } = atlasFigures(row.code, '/');
    const root = document.createElement('article');
    const art = document.createElement('section');
    art.dataset.acquisition = '';
    const signal = document.createElement('section');
    signal.dataset.signal = '';
    root.append(art, signal);
    const dispose = mountFigures(root, entry, images, { base: '/', id: 'checked' });
    expect(art.querySelector('svg[role=img]'), row.code).not.toBeNull();
    for (const key of ['view', 'layer', 'panel', 'signal', 'shadow', 'wide', 'large']) {
      const button = root.querySelector<HTMLButtonElement>('[data-vf="' + key + '"][aria-pressed=false]');
      button?.click();
    }
    expect(art.querySelector('svg[role=img]'), row.code).not.toBeNull();
    dispose();
    count++;
  }
  expect(count).toBe(157);
}, 90_000);
