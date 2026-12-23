// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import { rememberFinderVisit, claimFinderVisit, returnToFinder, takeFinderReturn } from './finder-return';
it('hands off verified same-tab catalogue visits once, not direct links or other referrers', () => {
  const base = location.origin + '/catalogue/';
  history.replaceState(null, '', '/catalogue/');
  const state = { matches: [{ id: 'model', anchors: ['23'] }], version: 'v' };
  rememberFinderVisit(base + 'model/#23', state);
  history.replaceState(null, '', '/catalogue/model/#23');
  const ref = vi.spyOn(document, 'referrer', 'get').mockReturnValue(location.origin + '/other/');
  expect(claimFinderVisit(base)).toBeUndefined();
  ref.mockReturnValue(base);
  const visit = claimFinderVisit(base);
  expect(visit?.view).toEqual(state);
  expect(claimFinderVisit(base)).toBeUndefined();
  if (!visit) throw new Error('Missing visit');
  expect(returnToFinder(visit)).toBe(true);
  history.replaceState(null, '', '/catalogue/');
  ref.mockReturnValue(base + 'model/');
  expect(takeFinderReturn()).toEqual(state);
  expect(takeFinderReturn()).toBeUndefined();
  vi.restoreAllMocks();
});
