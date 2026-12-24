import { describe, expect, it } from 'vitest';
import { LESIONS, orderedPairs, parsePair, reversePair, selectTarget, selectCoexisting, pairKey } from './model';
describe('directional selection without clinical inference', () => {
  it('exhausts all ordered pairs, exactly 56 directions and 28 reverse pairs', () => {
    const keys = new Set<string>();
    for (const [t] of LESIONS)
      for (const [c] of LESIONS) {
        const p = parsePair(new URLSearchParams({ target: t, coexisting: c }));
        if (t === c) {
          expect(p.error).toBeTruthy();
          continue;
        }
        expect(p).toEqual({ target: t, coexisting: c });
        const reverse = reversePair(p);
        expect(reverse).toEqual({ target: c, coexisting: t });
        expect(reversePair(reverse)).toEqual(p);
        keys.add(pairKey(t, c));
      }
    expect(keys.size).toBe(56);
    expect(orderedPairs()).toHaveLength(56);
    expect(orderedPairs().filter((p) => p.target.startsWith(p.coexisting.slice(0, 1)))).toHaveLength(8);
  });
  it('rejects unknown, repeated, incomplete coexisting, clears incompatible choices and reset is empty', () => {
    for (const query of [
      'target=foo',
      'target=AS&target=MR',
      'target=AS&coexisting=XX',
      'coexisting=MR',
      'target=AS&coexisting=AS',
      'target=AS&coexisting=MR&coexisting=TR',
    ])
      expect(parsePair(new URLSearchParams(query)).error).toBeTruthy();
    expect(parsePair(new URLSearchParams('target=AS'))).toEqual({ target: 'AS' });
    expect(parsePair(new URLSearchParams())).toEqual({});
    expect(selectTarget({ target: 'AS', coexisting: 'MR' }, 'MR')).toEqual({ target: 'MR' });
    expect(selectTarget({ target: 'AS', coexisting: 'MR' }, 'AR')).toEqual({ target: 'AR', coexisting: 'MR' });
    expect(selectCoexisting({ target: 'AS' }, 'AS')).toEqual({ target: 'AS' });
    expect(selectCoexisting({ target: 'AS' }, 'MR')).toEqual({ target: 'AS', coexisting: 'MR' });
    expect(selectCoexisting({}, 'MR')).toEqual({});
    expect(reversePair({ target: 'AS' })).toEqual({ target: 'AS' });
  });
});
