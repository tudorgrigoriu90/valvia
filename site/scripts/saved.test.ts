import { describe, expect, it } from 'vitest';
import { isSavedLink, readSaved, resolveSaved, savedEqual, writeSaved } from './saved';

describe('saved references', () => {
  it('accepts only canonical IDs and anchors', () => {
    expect(isSavedLink({ id: 'model:aortic-mosaic' })).toBe(true);
    expect(isSavedLink({ id: 'topic:primary-mr', anchor: 'severity' })).toBe(true);
    expect(isSavedLink({ id: 'https://example.com/' })).toBe(false);
    expect(isSavedLink({ id: 'topic:primary-mr', anchor: '?query=patient' })).toBe(false);
  });
  it('does not retain unexpected keys and tolerates blocked storage', () => {
    expect(
      readSaved({
        getItem: () => JSON.stringify([{ id: 'topic:primary-mr', query: 'private' }]),
      } as unknown as Storage),
    ).toEqual([{ id: 'topic:primary-mr' }]);
    expect(readSaved(undefined)).toEqual([]);
    expect(writeSaved(undefined, [])).toBe(false);
    expect(
      writeSaved(
        {
          setItem: () => {
            throw new Error('blocked');
          },
        } as unknown as Storage,
        [],
      ),
    ).toBe(false);
    expect(writeSaved({ setItem: () => undefined } as unknown as Storage, [{ id: 'topic:a' }])).toBe(true);
    expect(readSaved({ getItem: () => '{' } as unknown as Storage)).toEqual([]);
    expect(readSaved({ getItem: () => '{}' } as unknown as Storage)).toEqual([]);
    expect(savedEqual({ id: 'topic:a' }, { id: 'topic:a' })).toBe(true);
    expect(savedEqual({ id: 'topic:a', anchor: 'old' }, { id: 'topic:a' })).toBe(false);
  });
  it('falls back to the topic with a visible outdated-anchor flag', () => {
    const destinations = [
      { id: 'topic:primary-mr', title: 'Primary MR', path: 'mr/', sections: { severity: 'Severity' } },
    ];
    expect(resolveSaved({ id: 'topic:primary-mr', anchor: 'old' }, destinations)).toEqual({
      path: 'mr/',
      title: 'Primary MR',
      outdated: true,
    });
    expect(resolveSaved({ id: 'topic:primary-mr', anchor: 'severity' }, destinations)).toEqual({
      path: 'mr/#severity',
      title: 'Primary MR · Severity',
      outdated: false,
    });
    expect(resolveSaved({ id: 'model:missing' }, destinations)).toBeUndefined();
    expect(
      resolveSaved({ id: 'topic:primary-mr' }, [
        { ...{ id: 'topic:primary-mr', title: 'Primary MR', sections: {} }, path: 'https://example.com/' },
      ]),
    ).toBeUndefined();
  });
});
it('rejects model bookmarks tied to a particular row', () => {
  expect(isSavedLink({ id: 'model:a', anchor: 'size-23' })).toBe(false);
});
it('saves only verified, paired reference scopes and does not fall back to a different age', () => {
  const destinations = [{ id: 'topic:asd', title: 'ASD', path: 'asd/', sections: { rims: 'Rims' }, paired: ['rims'] }];
  const entry = { id: 'topic:asd', anchor: 'rims', age: 'paediatric' } as const;
  expect(isSavedLink(entry)).toBe(true);
  expect(isSavedLink({ id: 'model:a', age: 'adult' })).toBe(false);
  expect(isSavedLink({ id: 'topic:asd', anchor: 'rims', age: 'other' })).toBe(false);
  expect(resolveSaved(entry, destinations)).toEqual({
    path: 'asd/?section=rims&age=paediatric#rims',
    title: 'ASD · Rims · Paediatric',
    outdated: false,
  });
  expect(
    resolveSaved(entry, [{ id: 'topic:asd', title: 'ASD', path: 'asd/', sections: { rims: 'Rims' }, paired: [] }]),
  ).toBeUndefined();
  expect(savedEqual(entry, { ...entry, age: 'adult' })).toBe(false);
});

it('retired scoped systemic RV references keep the explicit child context', () => {
  const dest = [
    {
      id: 'topic:transposition',
      title: 'Transposition',
      path: 'transposition/',
      sections: { 'systemic-rv': 'Context' },
      paired: [],
    },
  ];
  expect(resolveSaved({ id: 'topic:transposition', anchor: 'systemic-rv', age: 'paediatric' }, dest)).toEqual({
    path: 'transposition/?section=systemic-rv&age=paediatric#systemic-rv',
    title: 'Transposition · Withdrawn evidence · Paediatric',
    outdated: false,
  });
});
