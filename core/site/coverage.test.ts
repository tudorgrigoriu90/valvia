import { expect, test } from 'vitest';
import { coverageLabel } from './coverage';
import { reviewStatus } from './version';
test('coverage and clinical review are independent', () => {
  expect(coverageLabel({ coverage: 'under-development' })).toBe('Under development');
  expect(coverageLabel({ coverage: 'partial' })).toBe('Partial coverage');
  expect(coverageLabel({ coverage: 'complete' })).toBeUndefined();
  expect(coverageLabel({})).toBeUndefined();
  expect(reviewStatus({ status: 'draft' }).reviewed).toBe(false);
});
