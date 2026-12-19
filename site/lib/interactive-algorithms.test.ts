import { describe, expect, it } from 'vitest';
import { isInteractiveAlgorithm } from './interactive-algorithms';

describe('interactive algorithms (CH-112)', () => {
  it('shows ESC/EACTS 2025 Figure 11 (severe primary MR) as an interactive decision tree', () => {
    expect(isInteractiveAlgorithm('primary-mr-intervention-thresholds', 'algorithm')).toBe(true);
  });

  it('keeps the other algorithms as static flowcharts until they are migrated', () => {
    expect(isInteractiveAlgorithm('asymptomatic-severe-as', 'algorithm')).toBe(false);
    expect(isInteractiveAlgorithm('primary-mr-intervention-thresholds', 'other')).toBe(false);
  });
});
