// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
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
} from './atlas-browser';
describe('atlas history and search', () => {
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
      '</ul></div><div data-atlas-empty hidden><p data-atlas-empty-text></p><button data-atlas-reset-modality></button><button data-atlas-reset-search></button></div><script type="application/json" data-atlas-data>' +
      JSON.stringify(records) +
      '</script></div>';
    const root = document.getElementById('fixture');
    if (!root) throw new Error('fixture absent');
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
