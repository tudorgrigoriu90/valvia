import { describe, expect, it } from 'vitest';
import { chooseParallelStart, rankParallelOutcomes } from './parallel-start';

describe('parallel opening selection', () => {
  it('keeps independent positive selections and removes only a deselected branch', () => {
    expect(chooseParallelStart(['hf'], 'emboli', true, 'none')).toEqual(['hf', 'emboli']);
    expect(chooseParallelStart(['hf', 'emboli'], 'hf', false, 'none')).toEqual(['emboli']);
  });
  it('makes the exclusive alternative mutually exclusive in both directions', () => {
    expect(chooseParallelStart(['hf', 'emboli'], 'none', true, 'none')).toEqual(['none']);
    expect(chooseParallelStart(['none'], 'infection', true, 'none')).toEqual(['infection']);
    expect(chooseParallelStart(['none'], 'none', false, 'none')).toEqual([]);
  });
  it('does not duplicate repeated checked selections', () => {
    expect(chooseParallelStart(['hf'], 'hf', true, 'none')).toEqual(['hf']);
  });
  it('displays emergency findings first without dropping separately reached outcomes', () => {
    const results = [
      { outcome: 'urgent', branch: 'a' },
      { outcome: 'emergency', branch: 'b' },
      { outcome: 'urgent', branch: 'c' },
      { outcome: 'unranked', branch: 'd' },
    ];
    expect(rankParallelOutcomes(results, ['emergency', 'urgent']).map((item) => item.branch)).toEqual([
      'b',
      'a',
      'c',
      'd',
    ]);
    expect(results.map((item) => item.branch)).toEqual(['a', 'b', 'c', 'd']);
  });
});
