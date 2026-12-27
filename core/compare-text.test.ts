import { describe, expect, it } from 'vitest';
import { compareText } from './compare-text';

describe('locale-independent text order', () => {
  it('uses the original UTF-16 order for case, punctuation, non-ASCII and supplementary characters', () => {
    const input = ['a', 'A', 'a-1', 'a_1', 'a:1', 'é', 'e', '😀', 'Å', 'aa', 'a1'];
    expect(input.toSorted(compareText)).toEqual(['A', 'a', 'a-1', 'a1', 'a:1', 'a_1', 'aa', 'e', 'Å', 'é', '😀']);
    expect(compareText('same', 'same')).toBe(0);
  });
});
