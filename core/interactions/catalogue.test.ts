import { describe, expect, it } from 'vitest';
import { LESIONS } from './model';
import { allCataloguePairs, catalogueKey, parseSelection, setSelection, selectionParams } from './catalogue';

describe('unordered interaction catalogue and directional adapter', () => {
  it('uses clinical registry order rather than lexical sort for all 28 pairs', () => {
    const pairs = allCataloguePairs();
    expect(pairs).toHaveLength(28);
    expect(new Set(pairs.map(([a, b]) => catalogueKey(a, b))).size).toBe(28);
    expect(catalogueKey('PR', 'TR')).toBe('TR+PR');
    for (const [a, b] of pairs) {
      expect(catalogueKey(a, b)).toBe(catalogueKey(b, a));
      expect(parseSelection(new URLSearchParams({ target: a, coexisting: b })).target).toBe(a);
      expect(parseSelection(new URLSearchParams({ target: b, coexisting: a })).target).toBe(b);
    }
  });
  it('deduplicates selections and preserves canonical active pair without inferring directions', () => {
    const state = parseSelection(new URLSearchParams('lesions=MR,AS,MR,AR&pair=MR,AS'));
    expect(state).toEqual({ lesions: ['AS', 'AR', 'MR'], pair: ['AS', 'MR'] });
    expect(selectionParams(state).toString()).toBe('lesions=AS%2CAR%2CMR&pair=AS%2CMR');
    expect(setSelection(state, ['MR', 'AS', 'TR']).pair).toEqual(['AS', 'MR']);
    expect(setSelection(state, ['TR', 'AR']).pair).toEqual(['AR', 'TR']);
    expect(
      setSelection(
        state,
        LESIONS.map(([id]) => id),
      ).lesions,
    ).toHaveLength(8);
  });
  it.each([
    'lesions=AS+MR',
    'lesions=AS,,MR',
    'lesions=AS,foo',
    'lesions=AS&pair=AS,MR',
    'lesions=AS,MR&pair=AS,AS',
    'lesions=AS,MR&pair=AS,TR',
    'lesions=AS&lesions=MR',
    'pair=AS,MR',
    'lesions=AS,MR&target=AS',
    'target=AS&target=MR',
    'target=AS&coexisting=AS',
    'coexisting=AS',
  ])('rejects malformed or conflicting input %s', (query) => {
    const result = parseSelection(new URLSearchParams(query));
    expect(result.error).toBeTruthy();
    expect(result.lesions).toEqual([]);
    expect(result.pair).toBeUndefined();
  });
  it('supports empty and one-lesion selections', () => {
    expect(parseSelection(new URLSearchParams())).toEqual({ lesions: [] });
    expect(parseSelection(new URLSearchParams('lesions=AS'))).toEqual({ lesions: ['AS'] });
    expect(parseSelection(new URLSearchParams('target=MR'))).toEqual({ lesions: ['MR'], target: 'MR' });
  });
});
