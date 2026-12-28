// @vitest-environment jsdom
import { createHash, webcrypto } from 'node:crypto';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { atlasEntry, atlasFigures, atlasIndex, atlasPayloadDigest } from '../lib/tte-atlas';
import { mountFigures, renderFigures } from '../atlas/figures.mjs';
import { methodTargets, targetFor, type MethodTarget } from '../lib/method-targets';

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

test('Echo by View links require a published destination and leave the underlying drawing intact', () => {
  const { entry, images } = atlasFigures('V08', '/valvia/');
  const options = { base: '/valvia/', id: 'public' };
  const closed = renderFigures(entry, images, options);
  const open = renderFigures(entry, images, { ...options, viewLinks: true });
  expect(open.acquisition).toContain('href="/valvia/echo-by-view/tte/');
  expect(closed.acquisition).not.toContain('echo-by-view');
  expect(closed.acquisition).toBe(open.acquisition.replace(/<a href="[^"]+">Echo by View[^<]+<\/a>/g, ''));
  expect(closed.signal).toBe(open.signal);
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
    expect(art.querySelector('a[href*="echo-by-view"]'), row.code).toBeNull();
    dispose();
    count++;
  }
  expect(count).toBe(157);
}, 90_000);

describe('measurement-specific Atlas arrivals', () => {
  beforeAll(() => {
    methodTargets();
  }, 45_000);

  function target(code: string, parameter: string) {
    const t = targetFor(code, parameter);
    if (!t) throw new Error('Missing fixture target ' + code + ' ' + parameter);
    return t;
  }

  function scaffold(t: MethodTarget, query: string) {
    history.replaceState(null, '', '/measurement-atlas/example/' + query);
    document.body.innerHTML =
      '<article><div data-focus-header hidden><strong></strong><a href="/all/">All illustrations</a></div>' +
      '<p data-method-note hidden></p><p data-intro>Article introduction</p>' +
      '<a href="/reference/#origin" data-related-reference="topic/section/origin" data-reference-context="Reference context">Origin</a></article>';
    const root = document.querySelector('article');
    if (!root) throw new Error('Missing article');
    root.dataset.atlasCode = t.code;
    root.dataset.methodTargets = JSON.stringify(methodTargets().filter((m) => m.code === t.code));
    return root;
  }

  function regular(t: MethodTarget, query = '?method=' + t.id) {
    const root = scaffold(t, query);
    root.insertAdjacentHTML(
      'beforeend',
      '<section class="plate" data-acquisition>Default image</section>' +
        '<section data-acquire-guide><dl><div>Sample A</div><div>Sample B</div></dl></section>' +
        '<section class="plate" data-signal>Default signal</section>' +
        '<section data-measure-guide><p class="formula">Width. Area.</p>' +
        '<ol><li>First</li><li>Second</li><li>Third</li></ol><ul><li>Check A</li><li>Check B</li><li>Check C</li></ul></section>',
    );
    const slot = root.querySelector<HTMLElement>('[data-acquisition]');
    if (!slot) throw new Error('Missing placement slot');
    const data = atlasFigures(t.code, '/');
    slot.dataset.payload = '/atlas-assets/' + t.code + '.json';
    slot.dataset.payloadSha = atlasPayloadDigest(data);
    vi.stubGlobal('crypto', webcrypto);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify(data))));
    return root;
  }

  async function mounted(root: HTMLElement) {
    await import('./approved-tte');
    await vi.waitFor(
      () => {
        expect(root.querySelector('[data-vf-active]')).not.toBeNull();
      },
      { timeout: 4000 },
    );
    expect(root.querySelector('.loading-method')).toBeNull();
  }
  const visible = (selector: string) =>
    [...document.querySelectorAll(selector + ':not([hidden])')].map((e) => e.textContent);

  test('a shared acquisition opened from the second tracing keeps its matching instructions', async () => {
    const t = target('S15', 'pressure-half-time');
    const root = regular(t, '?method=' + t.id + '&part=acquisition&panel=2');
    await mounted(root);
    expect(root.querySelector('[data-focus-header] strong')?.textContent).toBe(
      target('S15', 'mitral-mean-gradient').label,
    );
    expect(visible('[data-measure-guide] ol li')).toEqual(['First']);
    expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('mean gradient');
  });

  test('a direct gradient shortcut selects the envelope and only its matching steps', async () => {
    const t = target('S15', 'mitral-mean-gradient');
    const root = regular(t, '?method=' + t.id + '&from=topic%2Fsection%2Forigin');
    await mounted(root);
    expect(root.querySelector('[data-focus-header]:not([hidden]) strong')?.textContent).toBe(t.label);
    expect(root.querySelector('[data-method-note]:not([hidden])')?.textContent).toBe('Reference context');
    expect(root.querySelector('[data-intro]')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('[data-signal] + [data-measure-guide] + [data-acquisition]')).not.toBeNull();
    expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('mean gradient');
    expect(visible('[data-measure-guide] ol li')).toEqual(['First']);
    expect(visible('[data-measure-guide] ul li')).toEqual(['Check A']);
    expect(root.querySelector('[data-vf="panel"]')).toBeNull();
    history.replaceState({ list: 4 }, '');
    root.querySelector<HTMLButtonElement>('[data-signal] [data-page-step=previous]')?.click();
    expect(visible('[data-measure-guide] ol li')).toEqual(['Second', 'Third']);
    expect(root.querySelector('[data-method-note]')?.hasAttribute('hidden')).toBe(true);
    expect(new URL(location.href).searchParams.get('panel')).toBe('1');
    expect(history.state).toEqual({ list: 4 });
    root.querySelector<HTMLButtonElement>('[data-signal] [data-page-step=next]')?.click();
    expect(visible('[data-measure-guide] ol li')).toEqual(['First']);
    expect(new URL(location.href).searchParams.has('panel')).toBe(false);
    expect(root.querySelector('[data-method-note]:not([hidden])')?.textContent).toBe('Reference context');
    expect(root.querySelector('[data-signal] details.vf-tools')).not.toBeNull();
    expect(root.querySelector('[data-signal] .vf-toolbar > [data-vf="large"]')).not.toBeNull();
    expect(root.querySelector('[data-focus-header] a')?.getAttribute('href')).toBe('/all/');
  });

  test('an explicit acquisition request overrides signal-first presentation, keeping the PHT tracing', async () => {
    const t = target('S15', 'pressure-half-time');
    const root = regular(t, '?method=' + t.id + '&part=acquisition&from=unknown');
    await mounted(root);
    expect(root.querySelector('[data-acquisition] + [data-measure-guide]')).not.toBeNull();
    expect(root.querySelector('[data-method-note]')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('PHT');
    expect(visible('[data-measure-guide] ol li')).toEqual(['Second', 'Third']);
  });

  test.each([
    ['ar-jet-width-to-lvot-width', 'PLAX — jet and LVOT', 'Width', 'Sample A', 'Second'],
    ['ar-jet-area-to-lvot-area', 'PSAX — reference level', 'Area.', 'Sample B', 'Third'],
    ['vena-contracta-width', 'PLAX — vena contracta', undefined, 'Sample A', 'First'],
  ] as const)(
    'one AR page opens the exact %s target even with a competing view hint',
    async (parameter, caption, formula, acquire, measure) => {
      const t = target('V16', parameter);
      const root = regular(t, '?method=' + t.id + '&fromview=01A');
      await mounted(root);
      expect(root.querySelectorAll('[data-acquisition] figure')).toHaveLength(1);
      expect(root.querySelector('[data-acquisition] svg')?.getAttribute('aria-label')).toContain(caption);
      expect(root.querySelector('.formula')?.textContent).toBe(formula);
      expect(visible('[data-acquire-guide] dl div')).toEqual([acquire]);
      expect(visible('[data-measure-guide] ol li')).toEqual([measure]);
      if (parameter === 'vena-contracta-width') expect(root.querySelector('[data-signal]')).toBeNull();
    },
  );

  test('a worked signal can lead when requested for a paired structural illustration', async () => {
    const t = target('V15', 'mitral-valve-area');
    const root = regular(t, '?method=' + t.id + '&part=signal');
    await mounted(root);
    expect(root.querySelector('[data-signal] + [data-measure-guide]')).not.toBeNull();
    expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('cut levels');
  });

  test('an acquisition-only selection cannot expose an unrelated signal via a part hint', async () => {
    const t = target('P16', 'lv-gls');
    const root = regular(t, '?method=' + t.id + '&part=signal');
    await mounted(root);
    expect(root.querySelector('[data-signal]')).toBeNull();
    expect(root.querySelector('[data-acquisition] svg')?.getAttribute('aria-label')).toContain('LV');
  });

  test('a 3D RA curve never displays the adjacent 2D plate as the acquisition', async () => {
    const t = target('R17', 'ra-edv-index-3d');
    const root = regular(t);
    await mounted(root);
    expect(root.querySelector('[data-acquisition]')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('[data-signal] svg')).not.toBeNull();
  });

  test.each(['rap', 'ivc'] as const)(
    'a pulmonary pressure shortcut preserves the %s illustration and order',
    async (part) => {
      const t = target('R09', 'spap');
      const root = regular(t, '?method=' + t.id + '&part=' + part);
      await mounted(root);
      expect(root.querySelector('[data-acquisition] svg')?.getAttribute('aria-label')).toContain('IVC');
      expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('Sniff');
      expect(
        root.querySelector((part === 'rap' ? '[data-signal]' : '[data-acquisition]') + ' + [data-measure-guide]'),
      ).not.toBeNull();
    },
  );

  test.each(['?method=stale', '?method=mitral-mean-gradient&method=unknown', '?method=ar-pressure-half-time'])(
    'unrecognised or repeated Atlas method leaves the ordinary article intact (%s)',
    async (query) => {
      const root = regular(target('S15', 'mitral-mean-gradient'), query);
      await mounted(root);
      expect(root.querySelector('[data-focus-header]')?.hasAttribute('hidden')).toBe(true);
      expect(root.querySelector('[data-intro]')?.hasAttribute('hidden')).toBe(false);
      expect(root.querySelector('[data-acquisition] + [data-acquire-guide]')).not.toBeNull();
      expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('PHT');
      expect(root.querySelector('[data-vf="panel"]')).not.toBeNull();
      expect(visible('[data-measure-guide] ol li')).toHaveLength(3);
    },
  );

  test('duplicate context and part keys are ignored even with a valid method', async () => {
    const t = target('S15', 'pressure-half-time');
    const root = regular(t, '?method=' + t.id + '&from=topic/section/origin&from=other&part=acquisition&part=signal');
    await mounted(root);
    expect(root.querySelector('[data-method-note]')?.hasAttribute('hidden')).toBe(true);
    expect(root.querySelector('[data-signal] + [data-measure-guide]')).not.toBeNull();
  });

  test.each([
    ['S15', 'mitral-mean-gradient', 'signal'],
    ['V16', 'vena-contracta-width', 'acquisition'],
  ] as const)(
    'focused %s never leaves the wrong default illustration under a method title when loading fails',
    async (code, param, slot) => {
      const root = regular(target(code, param));
      let fail: () => void = () => {
        throw new Error('Request not started');
      };
      vi.stubGlobal(
        'fetch',
        () =>
          new Promise<Response>((resolve) => {
            fail = () => {
              resolve(new Response('Missing', { status: 404 }));
            };
          }),
      );
      await import('./approved-tte');
      expect(root.querySelector('.plate.loading-method')).not.toBeNull();
      fail();
      await vi.waitFor(() => {
        expect(root.querySelector('[data-' + slot + '] [role=status]')?.textContent).toContain('could not be loaded');
      });
      expect(root.textContent).not.toContain('Default');
      expect(root.querySelector('.loading-method')).toBeNull();
    },
  );

  test('absence of optional header markup does not prevent rendering the matched example', async () => {
    const root = regular(target('S15', 'mitral-mean-gradient'));
    root.querySelector('[data-focus-header]')?.remove();
    await mounted(root);
    expect(root.querySelector('[data-signal] svg')?.getAttribute('aria-label')).toContain('mean gradient');
  });

  test('a completed frame with missing template controls cannot display the default example', async () => {
    const t = target('M06', 'mitral-e-deceleration-time');
    const root = scaffold(t, '?method=' + t.id);
    const frame = document.createElement('iframe');
    root.append(frame);
    const doc = frame.contentDocument;
    if (!doc) throw new Error('Missing template');
    doc.body.innerHTML = '<main>Default peaks</main>';
    vi.spyOn(doc, 'readyState', 'get').mockReturnValue('complete');
    await import('./approved-tte');
    expect(root.querySelector('iframe')).toBeNull();
    expect(root.querySelector('[role=status]')?.textContent).toContain('could not be loaded');
  });

  test.each([
    ['&from=topic%2Fsection%2Forigin', true, true],
    ['&part=acquisition', true, false],
    ['#custom-section', false, false],
    ['', false, false],
  ] as const)(
    'the mitral inflow template selects DT and scrolls only to a visible, unanchored figure (%s)',
    async (suffix, scrollExpected, showNote) => {
      const t = target('M06', 'mitral-e-deceleration-time');
      const root = scaffold(t, '?method=' + t.id + suffix);
      const frame = document.createElement('iframe');
      root.append(frame);
      const doc = frame.contentDocument;
      if (!doc) throw new Error('Missing template');
      const scroll = vi.fn();
      const observe = vi.fn();
      vi.stubGlobal(
        'ResizeObserver',
        class {
          observe = observe;
          disconnect = vi.fn();
        },
      );
      vi.stubGlobal('scrollBy', scroll);
      vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
        fn(0);
      });
      // A slow frame already has its main element while controls further down are still in flight.
      doc.body.innerHTML = '<main></main>';
      const ready = vi.spyOn(doc, 'readyState', 'get').mockReturnValue('loading');
      await import('./approved-tte');
      expect(frame.style.visibility).toBe('hidden');
      expect(observe).not.toHaveBeenCalled();
      ready.mockReturnValue('complete');
      doc.body.innerHTML =
        '<main><input type="checkbox" id="gate"><input type="checkbox" id="colour"><input type="checkbox" id="measure">' +
        '<input type="radio" name="trace" id="peakEA" checked><input type="radio" name="trace" id="dtE">' +
        '<div class="anatomy"><svg></svg></div><div class="plot"><svg></svg></div><a href="#tail">Jump</a><p id="tail">Tail</p></main>';
      if (scrollExpected) {
        const selector = suffix.includes('acquisition') ? '.anatomy svg' : '.plot svg';
        const svg = doc.querySelector(selector);
        if (!svg) throw new Error('Missing test figure');
        Object.defineProperty(svg, 'getClientRects', { value: () => [new DOMRect()] });
        vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 200, 40, 40));
        vi.spyOn(frame, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 45, 300, 500));
      }
      frame.dispatchEvent(new Event('load'));
      expect(frame.style.visibility).toBe('');
      expect(doc.querySelector('#dtE:checked')).not.toBeNull();
      expect(doc.querySelector('#peakEA:checked')).toBeNull();
      expect(doc.querySelectorAll('input[type=checkbox]:checked')).toHaveLength(3);
      expect(observe).toHaveBeenCalledTimes(1);
      expect(scroll).toHaveBeenCalledTimes(scrollExpected ? 1 : 0);
      if (scrollExpected) expect(scroll).toHaveBeenCalledWith(0, 209);
      expect(root.querySelector('[data-method-note]')?.classList.contains('sticky-context')).toBe(showNote);
      const jump = doc.querySelector('a');
      if (!jump) throw new Error('Missing jump link');
      jump.click();
      expect(scroll).toHaveBeenCalledTimes(scrollExpected ? 2 : 1);
    },
  );
});
