import { describe, expect, it } from 'vitest';
import { getContent } from '../../site/lib/content';
import { joinReferences, type Binding, type ReferenceOccurrence, publicMethod } from './reference-join';
import { methodDigest, type LoadedMethod } from './atlas';
const entry = getContent().bundle.measurements.get('lvedd-2d-plax-adult');
if (!entry) throw new Error('test fixture missing');
const fixture = entry;
const occurrence = (key: string, age = 'adult'): ReferenceOccurrence => ({
  key,
  anchor: key,
  topic: 'synthetic',
  block: 'test',
  path: 'test/',
  title: 'Test only',
  heading: 'Synthetic',
  parameter: 'lvedd',
  label: 'Fixture',
  ages: [age],
  modalities: ['Echo'],
  techniques: ['TTE'],
  sources: ['ase-eacvi-2015-chamber-quantification'],
  labelled: true,
  reviewed: true,
});
const binding: Binding = {
  parameter: 'lvedd',
  age: 'adult',
  modality: 'Echo',
  route: 'TTE',
  technique: '2D',
  views: ['plax'],
  phase: 'End-diastole',
  convention: 'test-only',
  source: 'ase-eacvi-2015-chamber-quantification',
};
const approved = (id: string): LoadedMethod => {
  const method = {
    ...fixture.method,
    id,
    review: { status: 'approved' as const, reviewer: 'ovidiu40k' as const, date: '2026-01-01', digest: '' },
  };
  method.review.digest = methodDigest(method, fixture.svg);
  return { method, svg: fixture.svg };
};
describe('explicit occurrence join', () => {
  it('one method activates every mapped eligible occurrence, not paediatric, and withdrawal removes both edges', () => {
    const occ = [occurrence('a'), occurrence('b'), occurrence('child', 'paediatric')];
    const bindings = new Map(occ.map((o) => [o.key, binding]));
    const candidate = approved('synthetic-a');
    const conventions = new Map([[candidate.method.id, 'test-only']]);
    const joined = joinReferences(occ, bindings, [candidate], conventions);
    expect([...joined.forward.keys()]).toEqual(['a', 'b']);
    expect(joined.reverse.get(candidate.method.id)?.map((e) => e.occurrence.key)).toEqual(['a', 'b']);
    expect(joined.gaps).toContainEqual({
      key: 'child',
      parameter: 'lvedd',
      reason: 'incompatible scope or source edition',
    });
    expect(joinReferences(occ, bindings, [], conventions).forward.size).toBe(0);
    expect(joinReferences(occ, bindings, [], conventions).reverse.size).toBe(0);
  });
  it('rejects private and changed digest, ambiguous, and allows only explicit alternatives', () => {
    const occ = [occurrence('a')],
      bindings = new Map([['a', binding]]);
    const a = approved('synthetic-a'),
      b = approved('synthetic-b');
    const drafts = [
      { ...a, method: { ...a.method, review: { status: 'draft' as const } } },
      { ...a, svg: a.svg + ' ' },
    ];
    expect(drafts.every((x) => !publicMethod(x))).toBe(true);
    const conventions = new Map([
      [a.method.id, 'test-only'],
      [b.method.id, 'test-only'],
    ]);
    expect(joinReferences(occ, bindings, drafts, conventions).forward.size).toBe(0);
    expect(joinReferences(occ, bindings, [a, b], conventions).gaps[0]?.reason).toBe('ambiguous acquisition mapping');
    expect(
      joinReferences(occ, new Map([['a', { ...binding, alternatives: true }]]), [a, b], conventions).forward.get('a'),
    ).toHaveLength(2);
    expect(() => joinReferences([...occ, ...occ], bindings, [a], conventions)).toThrow('Duplicate');
    expect(() => joinReferences([], bindings, [a], conventions)).toThrow('missing');
  });
});
