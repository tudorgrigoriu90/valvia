// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  expandAtlasRows,
  freshAtlas,
  parseAtlas,
  searchRank,
  normalizeAtlas,
  mountAtlas,
  readEntry,
  writeEntry,
  fragmentId,
  revealAncestors,
  focusVisible,
  ownScrollRestoration,
  resetFreshScroll,
  restorePosition,
} from './atlas-browser';
describe('atlas history and search', () => {
  it('restores all clinical, technique and search occurrences from unique Home anchors', () => {
    document.body.innerHTML = `
      <main>
        <details data-atlas-group id="first"><ul data-atlas-members="0"><li data-atlas-row="one"><a id="atlas-card-one" href="/one/">One</a></li></ul></details>
        <details data-atlas-group id="second"><ul data-atlas-members="0 1"><li data-atlas-row="two"><a id="atlas-card-two" href="/two/">Two</a></li></ul></details>
        <details data-atlas-group id="linear"><ul data-atlas-members="1 0"></ul></details>
        <ul data-atlas-members="0 1"></ul>
      </main>`;
    const records = [{ id: 'one' }, { id: 'two' }];
    expandAtlasRows(document.body, records);
    expandAtlasRows(document.body, records);
    expect(document.querySelectorAll('a')).toHaveLength(7);
    expect(document.querySelectorAll('[id^=atlas-card-]')).toHaveLength(2);
    expect(document.querySelector('#second-one')?.getAttribute('href')).toBe('/one/');
    expect(document.querySelector('#home-atlas-search-one')).not.toBeNull();
    expect([...document.querySelectorAll('#linear a')].map((a) => a.id)).toEqual(['linear-two', 'linear-one']);
    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    document.body.innerHTML = '';
  });
  it('resets malformed snapshots and never coerces modes', () => {
    expect(parseAtlas(null)).toEqual(freshAtlas());
    expect(
      parseAtlas({
        browse: 'other',
        modality: 'adult',
        query: 3,
        expanded: { clinical: [null, 'rv', 'rv', 3], technique: 'linear' },
      }),
    ).toEqual({ ...freshAtlas(), expanded: { clinical: ['rv'], technique: [] } });
    expect(
      parseAtlas({
        browse: 'technique',
        modality: 'TEE',
        query: 'e′',
        expanded: { clinical: ['atria'], technique: ['tdi'] },
      }),
    ).toEqual({
      browse: 'technique',
      modality: 'TEE',
      query: 'e′',
      expanded: { clinical: ['atria'], technique: ['tdi'] },
    });
  });
  it('folds punctuation and ranks exact aliases without confusing E and e prime', () => {
    const e = { title: 'Mitral inflow E/A', aliases: ['E wave', 'A wave'] };
    const prime = { title: 'Mitral annular e′', aliases: ['e′', 'e prime'] };
    expect(normalizeAtlas('  E / A  ')).toBe('e/a');
    expect(searchRank(prime, "e'")).toBe(0);
    expect(searchRank(prime, 'E')).toBe(Infinity);
    expect(searchRank(e, 'E')).toBe(1 + 1);
    expect(searchRank(e, 'e′')).toBe(Infinity);
    expect(searchRank({ title: 'LA volume index', aliases: ['LAVI'] }, 'lavi')).toBe(0);
  });
  it('filters isolated TTE, TEE and dual-modality fixture IDs without duplicating search hits', () => {
    const records = [
      { id: 'tte', title: 'TR Vmax', aliases: ['TR Vmax'], modalities: ['TTE'] },
      { id: 'both', title: 'Shared TR Vmax', aliases: ['TR Vmax'], modalities: ['TTE', 'TEE'] },
      { id: 'tee', title: 'TEE TR Vmax', aliases: ['TR Vmax'], modalities: ['TEE'] },
    ];
    const rows = records
      .map((r) => '<li data-atlas-row="' + r.id + '"><a href="/' + r.id + '/">' + r.title + '</a></li>')
      .join('');
    const panel = (tab: string) =>
      '<section data-atlas-panel="' +
      tab +
      '"><h3 data-atlas-fallback-heading>Group</h3><details data-atlas-group="tr"><summary>Group</summary><ul>' +
      rows +
      '</ul></details></section>';
    document.body.innerHTML =
      '<div id="fixture"><div data-atlas-controls hidden><input data-atlas-query><button data-atlas-tab="clinical" id="c"></button><button data-atlas-tab="technique" id="t"></button><input type="radio" data-atlas-modality value="all"><input type="radio" data-atlas-modality value="TTE"><input type="radio" data-atlas-modality value="TEE"><p data-atlas-status></p></div>' +
      panel('clinical') +
      panel('technique') +
      '<div data-atlas-search-results hidden><ul>' +
      rows +
      '</ul></div><div data-atlas-empty hidden><p data-atlas-empty-text></p><button data-atlas-reset-modality></button><button data-atlas-reset-search></button></div></div>';
    const root = document.getElementById('fixture');
    if (!root) throw new Error('fixture absent');
    root.setAttribute('data-atlas-data', JSON.stringify(records));
    const controller = mountAtlas(root, () => {
      /* no history in isolated fixture */
    });
    controller.restore({
      browse: 'clinical',
      modality: 'TEE',
      query: 'TR Vmax',
      expanded: { clinical: ['tr'], technique: [] },
    });
    expect(
      [...root.querySelectorAll('[data-atlas-search-results] [data-atlas-row]:not([hidden])')].map((e) =>
        e.getAttribute('data-atlas-row'),
      ),
    ).toEqual(['both', 'tee']);
    expect(root.textContent).not.toContain('withheld');
    controller.restore({
      browse: 'technique',
      modality: 'TTE',
      query: '',
      expanded: { clinical: ['tr'], technique: ['tr'] },
    });
    expect(
      [...root.querySelectorAll('[data-atlas-panel=technique] [data-atlas-row]:not([hidden])')].map((e) =>
        e.getAttribute('data-atlas-row'),
      ),
    ).toEqual(['tte', 'both']);
    expect(controller.snapshot().expanded).toEqual({ clinical: ['tr'], technique: ['tr'] });
    document.body.innerHTML = '';
  });
});

describe('approved Atlas on Home', () => {
  function element(selector: string): HTMLElement;
  function element<T extends HTMLElement>(selector: string, kind: new () => T): T;
  function element(selector: string, kind: new () => HTMLElement = HTMLElement) {
    const node = document.querySelector(selector);
    if (!(node instanceof kind)) throw Error('Missing fixture ' + selector);
    return node;
  }
  function home(tteOnly = false) {
    document.body.innerHTML = `
      <details data-atlas-home><summary>Atlas</summary>
      <section data-atlas-browser="home">
        <div data-atlas-controls hidden>
          <input data-atlas-query><button data-atlas-clear>Clear</button>
          <button data-atlas-tab="clinical" id="clinical">Clinical topic</button>
          <button data-atlas-tab="technique" id="technique">Measurement technique</button>
          ${tteOnly ? '' : '<input type="radio" name="mode" data-atlas-modality value="all">'}
          <input type="radio" name="mode" data-atlas-modality value="TTE">
          <input type="radio" name="mode" data-atlas-modality value="TEE" ${tteOnly ? 'disabled' : ''}>
          <p data-atlas-status></p>
        </div>
        <section data-atlas-panel="clinical"><h3 data-atlas-fallback-heading>Clinical topic</h3>
          <details data-atlas-group="mitral" id="mitral"><summary>Mitral</summary>
            <ul data-atlas-members="0">
              <li data-atlas-row="ratio" data-slot="0" data-terms="F06|DVI"><a id="atlas-card-ratio" href="/ratio/"><strong>Mitral VTI ratio</strong><span>Adult TTE · Doppler</span></a></li>
            </ul>
          </details>
          <details data-atlas-group="tricuspid" id="tricuspid"><summary>Tricuspid</summary>
            <ul data-atlas-members="1">
              <li data-atlas-row="colour" data-slot="1" data-terms="V21|TR"><a id="atlas-card-colour" href="/colour/"><strong>Prosthetic TR</strong><span>Adult TTE · Colour</span></a></li>
            </ul>
          </details>
        </section>
        <section data-atlas-panel="technique" hidden><h3 data-atlas-fallback-heading>Technique</h3>
          <details data-atlas-group="tech" id="tech" hidden><summary>Doppler</summary><ul data-atlas-members="1 0"></ul></details>
        </section>
        <div data-atlas-search-results hidden><ul data-atlas-members="0 1"></ul></div>
        <div data-atlas-empty hidden><p data-atlas-empty-text></p>
          <button data-atlas-reset-modality>Show all modalities</button><button data-atlas-reset-search>Clear search</button>
        </div>
      </section></details>`;
    const shell = element('[data-atlas-home]', HTMLDetailsElement);
    const changed = vi.fn();
    const browser = mountAtlas(element('[data-atlas-browser]'), changed);
    const open = () => {
      shell.open = true;
      shell.dispatchEvent(new Event('toggle'));
    };
    const query = element('[data-atlas-query]', HTMLInputElement);
    const search = (value: string) => {
      query.value = value;
      query.dispatchEvent(new Event('input'));
    };
    return { browser, changed, open, search, query };
  }
  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });
  it('hydrates a closed Home only on expansion, with one result per method and preserved method context', () => {
    const { open, search, query } = home();
    expect(document.querySelectorAll('a')).toHaveLength(2);
    expect(element('[data-atlas-controls]').hidden).toBe(false);
    open();
    open();
    expect(document.querySelectorAll('a')).toHaveLength(6);
    expect(element('#tech').hidden).toBe(false);
    expect(element('#tech-colour').getAttribute('href')).toBe('/colour/');
    search('V21');
    expect(element('[data-atlas-status]').textContent).toBe('1 matching measurement');
    expect(element('#home-atlas-search-colour').parentElement?.hidden).toBe(false);
    expect(element('#home-atlas-search-ratio').parentElement?.hidden).toBe(true);
    search('Adult TTE');
    expect(element('[data-atlas-status]').textContent).toBe('2 matching measurements');
    search('Adult DVI');
    expect(element('#home-atlas-search-ratio').parentElement?.hidden).toBe(false);
    search('missing');
    expect(element('[data-atlas-empty-text]').textContent).toBe('No matching measurements');
    element('[data-atlas-reset-search]').click();
    expect(query.value).toBe('');
    expect(document.activeElement).toBe(query);
    search('mitral');
    element('[data-atlas-clear]').click();
    expect(element('[data-atlas-search-results]').hidden).toBe(true);
  });
  it('restores a saved technique group on first open, then maintains independent groups across keyboard navigation', () => {
    const { browser, changed, open } = home();
    browser.restore({ ...freshAtlas(), browse: 'technique', expanded: { clinical: ['mitral'], technique: ['tech'] } });
    open();
    expect(element('[data-atlas-panel="technique"]').hidden).toBe(false);
    changed.mockClear();
    const group = element('#tech', HTMLDetailsElement);
    group.open = false;
    group.dispatchEvent(new Event('toggle'));
    group.dispatchEvent(new Event('toggle'));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(browser.snapshot().expanded).toEqual({ clinical: ['mitral'], technique: [] });
    const key = (value: string) =>
      element('#' + browser.snapshot().browse).dispatchEvent(
        new KeyboardEvent('keydown', { key: value, cancelable: true }),
      );
    expect(key('Enter')).toBe(true);
    for (const [press, target] of [
      ['ArrowLeft', 'clinical'],
      ['ArrowRight', 'technique'],
      ['Home', 'clinical'],
      ['End', 'technique'],
    ] as const) {
      expect(key(press)).toBe(false);
      expect(document.activeElement).toBe(element('#' + target));
      expect(element('#' + target).getAttribute('aria-selected')).toBe('true');
    }
    element('#clinical').click();
    expect(browser.snapshot().browse).toBe('clinical');
    expect(element('#mitral', HTMLDetailsElement).open).toBe(true);
  });
  it('normalizes unavailable filters on Home while retaining the search, browse tab and expanded groups', () => {
    const { browser, open, query } = home(true);
    for (const modality of ['TEE', 'all']) {
      browser.restore({ browse: 'technique', query: 'V21', expanded: { technique: ['tech'] }, modality });
      open();
      expect(browser.snapshot()).toMatchObject({
        browse: 'technique',
        modality: 'TTE',
        expanded: { technique: ['tech'] },
      });
      expect(query.value).toBe('V21');
      expect(element('[value=TTE]', HTMLInputElement).checked).toBe(true);
      expect(element('[data-atlas-status]').textContent).toBe('1 matching measurement');
      expect(element('[data-atlas-empty]').hidden).toBe(true);
      expect(browser.reveal(element('#atlas-card-ratio'))).toBe(true);
      expect(browser.snapshot()).toMatchObject({ browse: 'clinical', query: '', modality: 'TTE' });
    }
  });
  it('clears incompatible filters on a deep link while unrelated links leave the selection alone', () => {
    const { browser, open, search, query } = home();
    open();
    const tee = element('[value=TEE]', HTMLInputElement);
    tee.dispatchEvent(new Event('change'));
    expect(browser.snapshot().modality).toBe('all');
    tee.click();
    expect(element('[data-atlas-empty-text]').textContent).toContain('No TEE measurements');
    expect(element('[data-atlas-reset-search]').hidden).toBe(true);
    element('[data-atlas-reset-modality]').click();
    expect(document.activeElement).toBe(element('[value=all]'));
    search('F06');
    tee.click();
    expect(browser.reveal(document.body)).toBe(false);
    expect(browser.reveal(query)).toBe(false);
    expect(browser.snapshot()).toMatchObject({ query: 'F06', modality: 'TEE' });
    expect(browser.reveal(element('#tech-colour'))).toBe(true);
    expect(browser.snapshot()).toMatchObject({
      browse: 'technique',
      query: '',
      modality: 'all',
      expanded: { technique: ['tech'] },
    });
    expect(browser.reveal(element('[data-atlas-panel=clinical]'))).toBe(true);
    expect(browser.reveal(element('#atlas-card-ratio'))).toBe(true);
    expect(browser.snapshot().expanded).toEqual({ clinical: ['mitral'], technique: ['tech'] });
  });
  it('returns to a visible disclosure if the previous occurrence was filtered, avoiding the sticky header', () => {
    const { open } = home();
    open();
    const summary = element('#mitral summary');
    const card = element('#atlas-card-ratio');
    const header = document.createElement('header');
    header.className = 'site-header--home';
    document.body.prepend(header);
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
      callback(0);
      return 1;
    });
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    const adjust = vi.spyOn(window, 'scrollBy').mockImplementation(() => undefined);
    const visible = (node: HTMLElement, top: number) => {
      const rect = new DOMRect(0, top, 10, 40);
      vi.spyOn(node, 'getClientRects').mockReturnValue([rect] as unknown as DOMRectList);
      vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(rect);
    };
    visible(header, 0);
    visible(summary, 30);
    restorePosition(-20, card.id, null);
    expect(scroll).toHaveBeenCalledWith(0, 0);
    expect(document.activeElement).toBe(summary);
    expect(adjust).toHaveBeenCalledWith({ top: -10, left: 0, behavior: 'instant' });
    visible(card, window.innerHeight - 30);
    restorePosition(Infinity, card.id, summary);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(card);
    expect(adjust).toHaveBeenLastCalledWith({ top: 10, left: 0, behavior: 'instant' });
    header.remove();
    restorePosition(null, undefined, summary);
    expect(document.activeElement).toBe(summary);
    expect(adjust).toHaveBeenCalledTimes(2);
  });
});

describe('history entry utilities', () => {
  it('merges surrounding history without reviving stale nested fields', () => {
    history.replaceState({ other: 7, valviaHome: { card: 'old', scroll: 900 } }, '');
    writeEntry('valviaHome', { sections: {} });
    expect(history.state).toEqual({ other: 7, valviaHome: { sections: {} } });
    expect(readEntry('valviaHome')).toEqual({ sections: {} });
    expect(readEntry('missing')).toEqual({});
    history.replaceState(null, '');
    expect(readEntry('valviaAtlas')).toEqual({});
    const spy = vi.spyOn(history, 'replaceState').mockImplementation(() => {
      throw Error('denied');
    });
    expect(() => {
      writeEntry('valviaHome', {});
    }).not.toThrow();
    spy.mockRestore();
  });
  it('decodes safe deep links, leaves malformed ones literal, and reveals nested native groups', () => {
    history.replaceState({}, '', '#atlas-card-%65');
    expect(fragmentId()).toBe('atlas-card-e');
    history.replaceState({}, '', '#bad%');
    expect(fragmentId()).toBe('bad%');
    document.body.innerHTML =
      '<details><summary>Outer</summary><details><summary>Inner</summary><a id="example" href="#example">Example</a></details></details>';
    const link = document.getElementById('example');
    if (!link) throw Error('missing fixture');
    revealAncestors(link);
    expect([...document.querySelectorAll('details')].every((d) => d.open)).toBe(true);
    focusVisible(link);
    expect(document.activeElement).toBe(link);
    document.body.innerHTML = '';
    history.replaceState({}, '', '/');
  });
  it('resets scroll only on fresh non-fragment entry', () => {
    const scroll = vi.spyOn(window, 'scrollTo').mockImplementation(() => {
      /* jsdom */
    });
    ownScrollRestoration();
    expect(history.scrollRestoration).toBe('manual');
    resetFreshScroll();
    expect(scroll).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
    scroll.mockClear();
    history.replaceState({}, '', '#explicit');
    resetFreshScroll();
    expect(scroll).not.toHaveBeenCalled();
    history.replaceState({}, '', '/');
    scroll.mockRestore();
  });
});

describe('direct method links', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });
  it('preserves the base, switches the specific target and restores the original article on a broad search', () => {
    document.body.innerHTML = `
      <section data-atlas-browser="atlas">
        <div data-atlas-controls hidden>
          <input data-atlas-query><button data-atlas-clear>Clear</button>
          <div data-atlas-options>
            <button data-atlas-tab="clinical" id="clinical">Clinical topic</button>
            <button data-atlas-tab="technique" id="technique">Measurement technique</button>
          </div>
          <fieldset class="atlas-modality" hidden></fieldset>
          <p data-atlas-status></p>
        </div>
        <section data-atlas-panel="clinical"><h3 data-atlas-fallback-heading>Clinical</h3></section>
        <section data-atlas-panel="technique"><h3 data-atlas-fallback-heading>Technique</h3></section>
        <div data-atlas-search-results hidden>
          <ul><li data-atlas-row="ar"><a href="/prefix/ar/" id="ar">
            <span class="atlas-method-title">AR colour</span><span class="atlas-method-context">Adult TTE · Colour</span>
          </a></li></ul>
        </div>
        <div data-atlas-empty hidden><p data-atlas-empty-text></p>
          <button data-atlas-reset-modality></button><button data-atlas-reset-search></button>
        </div>
      </section>`;
    const root = document.querySelector<HTMLElement>('[data-atlas-browser]');
    if (!root) throw new Error('Missing fixture');
    root.dataset.atlasData = JSON.stringify([{ id: 'ar', title: 'AR colour', aliases: ['V16'], modalities: ['TTE'] }]);
    root.dataset.atlasMethods = JSON.stringify([
      [
        ['vc', 'Vena contracta width', 'VCW'],
        ['jet', 'Jet width', ''],
        ['a', 'Site A', 'test'],
        ['b', 'Site B', 'test'],
      ],
    ]);
    const controller = mountAtlas(root, vi.fn());
    const result = () => document.querySelector('#ar');
    controller.restore({ query: 'jet width', modality: 'TEE' });
    expect(controller.snapshot().modality).toBe('all');
    expect(result()?.getAttribute('href')).toBe('/prefix/ar/?method=jet');
    expect(result()?.textContent).toContain('Jet width');
    expect(document.querySelector('[data-atlas-options]')?.hasAttribute('hidden')).toBe(true);
    controller.restore({ query: 'VCW' });
    expect(result()?.getAttribute('href')).toBe('/prefix/ar/?method=vc');
    expect(result()?.textContent).toContain('Vena contracta width · VCW');
    controller.restore({ query: 'test' });
    expect(document.querySelector('#ar-b')?.getAttribute('href')).toBe('/prefix/ar/?method=b');
    expect(document.querySelector('[data-atlas-status]')?.textContent).toBe('2 matching measurements');
    controller.restore({ query: 'V16' });
    expect(result()?.getAttribute('href')).toBe('/prefix/ar/');
    expect(result()?.textContent).toContain('AR colour');
    expect(document.querySelector('#ar-b')).toBeNull();
    controller.restore({ query: 'DT' });
    expect(document.querySelector('[data-atlas-search-results]')?.hasAttribute('hidden')).toBe(true);
    controller.restore({ query: '' });
    expect(document.querySelector('[data-atlas-options]')?.hasAttribute('hidden')).toBe(false);
  });
});
