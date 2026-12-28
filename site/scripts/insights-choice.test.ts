// @vitest-environment jsdom
import { describe, it, beforeEach, afterEach, expect, vi } from 'vitest';
import {
  CHOICE,
  REMINDER,
  expiresAfterSixMonths,
  readChoice,
  storeChoice,
  pendingConfirmation,
  createVisit,
} from './insights-choice';
const revision = 'v1-0123456789abcdef0123';
beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
describe('the choice and one-time notice have independent lifetimes', () => {
  it('uses six calendar months at month end, with no renewal or identity field', () => {
    const jan = Date.UTC(2026, 0, 31, 11, 45);
    expect(expiresAfterSixMonths(jan)).toBe(Date.UTC(2026, 6, 31, 11, 45));
    expect(expiresAfterSixMonths(Date.UTC(2027, 7, 31))).toBe(Date.UTC(2028, 1, 29));
    expect(storeChoice(revision, true, false, jan)).toBe(true);
    expect(readChoice(revision, jan + 5000)).toEqual({
      version: revision,
      allowed: true,
      expires: expiresAfterSixMonths(jan),
    });
    expect(readChoice(revision, expiresAfterSixMonths(jan))).toBeNull();
    expect(localStorage.length).toBe(1);
  });
  it('requires a current yes, preserves a no and never schedules a second reminder', () => {
    expect(readChoice(revision)).toBeNull();
    expect(storeChoice(revision, true, false)).toBe(true);
    expect(readChoice('v1-new')).toBeNull();
    expect(storeChoice(revision, false, true)).toBe(true);
    expect(readChoice('v1-new')?.allowed).toBe(false);
    expect(pendingConfirmation('v1-new', true)).toBe(false);
    expect(pendingConfirmation(revision)).toBe(true);
    expect(pendingConfirmation(revision, true)).toBe(true);
    expect(pendingConfirmation(revision, true)).toBe(false);
    storeChoice(revision, false, true);
    storeChoice(revision, true, false);
    expect(localStorage.getItem(REMINDER)).toBeNull();
    expect(pendingConfirmation(revision)).toBe(false);
    storeChoice(revision, false, false);
    expect(pendingConfirmation(revision)).toBe(false);
  });
  it('ignores malformed, invalid, extra, expired or implausibly long choices', () => {
    for (const raw of [
      '{',
      'null',
      '"yes"',
      '{}',
      ...[
        { version: revision, allowed: 1, expires: Date.now() + 1000 },
        { version: null, allowed: true, expires: Date.now() + 1000 },
        { version: revision, allowed: true, expires: Date.now() + 1000, x: 1 },
        { version: revision, allowed: true, expires: Number.MAX_SAFE_INTEGER },
        { version: revision, allowed: true, expires: 0 },
        { version: revision, allowed: true, expires: 'x' },
      ].map((value) => JSON.stringify(value)),
    ]) {
      localStorage.setItem(CHOICE, raw);
      expect(readChoice(revision)).toBeNull();
    }
    expect(pendingConfirmation(revision)).toBe(false);
  });
  it('does not turn a failed write into consent or retain a previous yes after failed withdrawal', () => {
    storeChoice(revision, true, false);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw Error('quota');
    });
    expect(storeChoice(revision, false, false)).toBe(false);
    expect(readChoice(revision)).toBeNull();
    expect(storeChoice(revision, true, false)).toBe(false);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw Error('blocked');
    });
    expect(readChoice(revision)).toBeUndefined();
  });
  it('honours refusal even if saving the separate flag fails', () => {
    const save = Storage.prototype.setItem.bind(localStorage);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === REMINDER) throw Error('flag denied');
      save(key, value);
    });
    expect(storeChoice(revision, false, true)).toBe(true);
    expect(readChoice(revision)?.allowed).toBe(false);
    expect(pendingConfirmation(revision, true)).toBe(false);
  });
  it('never asks when a distinct visit cannot be established', () => {
    const visit = createVisit(vi.fn());
    const show = vi.fn();
    visit.enter();
    visit.claim(() => true, show);
    visit.leave();
    expect(show).not.toHaveBeenCalled();
  });
});
