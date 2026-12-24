import { describe, expect, it } from 'vitest';
import { interactionDigest, publicPayload } from './registry';
import { resolvePair, type Claim, type Interaction, type InteractionSource } from './model';
import { INTERACTION_RECORDS, INTERACTION_SOURCES } from './records';
// Opaque, test-only data. Never published or presented as a clinical claim.
const source: InteractionSource = {
  id: 'test-document',
  title: 'Opaque test source',
  authors: 'Test only',
  year: 2026,
  type: 'Consensus',
  doi: '10.1234/fixture',
};
const claim: Claim = { text: 'opaque-test-value', citations: [{ sourceId: source.id, locator: 'test locator' }] };
const record: Interaction = {
  schemaVersion: 1,
  target: 'AS',
  coexisting: 'MR',
  applicability: [claim],
  impact: claim,
  mechanism: claim,
  parameters: [
    {
      parameterId: 'test-param',
      effect: 'variable-or-context-dependent',
      effectEvidence: claim,
      mechanism: claim,
      reliability: claim,
    },
  ],
  misleadingFindings: [],
  alternatives: [],
  limitations: [],
  conflictingEvidence: [],
  review: { status: 'draft' },
};
const params = new Map([['test-param', 'Opaque parameter']]);
describe('interaction publication gate', () => {
  it('ships no interaction records or cited source payload', () => {
    expect(publicPayload(INTERACTION_RECORDS, INTERACTION_SOURCES, params)).toEqual({
      records: [],
      sources: [],
      parameters: {},
    });
  });
  it('only emits a reviewed exact digest; reverse remains empty; excludes draft sources', () => {
    const approved: Interaction = {
      ...record,
      review: {
        status: 'approved',
        reviewerId: 'ovidiu40k',
        reviewedAt: '2026-01-01',
        contentDigest: interactionDigest(record, new Map([[source.id, source]])),
      },
    };
    const reversed: Interaction = { ...record, target: 'MR', coexisting: 'AS', review: { status: 'pending' } };
    const payload = publicPayload([approved, reversed], [source], params);
    expect(payload.records).toEqual([approved]);
    expect(resolvePair(payload.records, { target: 'AS', coexisting: 'MR' })).toBe(approved);
    expect(resolvePair(payload.records, { target: 'MR', coexisting: 'AS' })).toBeUndefined();
    expect(publicPayload([record], [source], params)).toEqual({ records: [], sources: [], parameters: {} });
    expect(() => publicPayload([{ ...approved, impact: { ...claim, text: 'changed' } }], [source], params)).toThrow(
      'approval digest',
    );
    expect(() => publicPayload([approved], [{ ...source, title: 'changed' }], params)).toThrow('approval digest');
  });
  it('rejects duplicate pairs, invalid scope, orphan citations, unknown parameters and effect', () => {
    expect(() => publicPayload([record, record], [source], params)).toThrow('Duplicate');
    expect(() => publicPayload([{ ...record, coexisting: 'AS' }], [source], params)).toThrow(
      'Invalid interaction pair',
    );
    expect(() => publicPayload([record], [], params)).toThrow('Uncited');
    expect(() => publicPayload([record], [source], new Map())).toThrow('Unknown parameter');
    expect(() => publicPayload([record], [{ ...source, doi: 'invalid' }], params)).toThrow(
      'Invalid interaction source',
    );
  });
});
