import { describe, expect, it } from 'vitest';
import { getContent } from '../../site/lib/content';
import { blockAgeApplicability } from './applicability';
import { localPair, scopeLabel, scopeAge } from './local-scope';

describe('contextual population scopes', () => {
  it('only treats explicitly enumerated dual-age datasets as paired, never unrelated narrative', () => {
    const { bundle } = getContent();
    const pairs = [...bundle.topics.values()].flatMap((topic) =>
      (topic.blocks ?? []).filter((block) => localPair(topic, block)).map((block) => topic.id + '/' + block.id),
    );
    expect(pairs.sort()).toEqual([
      'atrial-septal-defect/rims',
      'atrial-septal-defect/small-asd',
      'patent-foramen-ovale/asa',
      'repaired-tetralogy-of-fallot/cmr-surveillance',
      'repaired-tetralogy-of-fallot/rvot-obstruction',
      'repaired-tetralogy-of-fallot/severe-pr',
      'rheumatic-heart-disease-criteria/carditis',
      'rheumatic-heart-disease-criteria/pathological-mr',
      'transposition/after-arterial-switch',
      'transposition/systemic-rv',
    ]);
    for (const topic of bundle.topics.values())
      for (const block of topic.blocks ?? []) {
        expect(blockAgeApplicability(topic, block)).not.toBe('unknown');
      }
  });
  it('labels scope explicitly, never defaults an unknown scope to adult', () => {
    expect(scopeLabel('adult')).toBe('Adults');
    expect(scopeLabel('paediatric')).toBe('Paediatric');
    expect(scopeLabel('both')).toBe('Adults and children');
    expect(scopeLabel('unknown')).toBe('Applicability not established');
    expect(scopeAge('adult')).toBe('adult');
    expect(scopeAge('paediatric')).toBe('paediatric');
    expect(scopeAge('both')).toBeUndefined();
    expect(scopeAge('bogus')).toBeUndefined();
  });
});
it('fails closed if a registry pairing changes applicability, loses values, or has an unpaired technique', () => {
  const { bundle } = getContent();
  const topic = bundle.topics.get('atrial-septal-defect');
  const block = topic?.blocks?.find((b) => b.id === 'rims');
  if (!topic || block?.type !== 'threshold-list') throw new Error('fixture absent');
  expect(() => localPair(topic, { ...block, ageApplicability: 'adult' })).toThrow('Review changed local age pairing');
  expect(() => localPair(topic, { ...block, ageApplicability: 'both', values: [] })).toThrow(
    'Review changed local age pairing',
  );
  expect(() => localPair(topic, { ...block, values: block.values.slice(1) })).toThrow(
    'Review changed local age pairing',
  );
});
