import { describe, expect, it } from 'vitest';
import { inventory } from './inventory';
import type { ContentBundle, LoadedTopic } from '../../core/content/types';

const topic: LoadedTopic = {
  id: 'a',
  title: 'A',
  slug: 'a',
  order: 0,
  parent: null,
  population: 'adult',
  wave: 'W1',
  status: 'published',
  blocks: [
    {
      id: 'n',
      type: 'note',
      tag: 'METH',
      text: 'Original source statement',
      citation: { source: 's', locator: { page: '1' } },
    },
  ],
};
const bundle = (updated = false): ContentBundle => ({
  topics: new Map([['a', topic]]),
  parameters: new Map(),
  prosthetics: new Map(),
  measurements: new Map(),
  sources: new Map([['s', { id: 's', title: updated ? 'Revised' : 'Original' } as never]]),
});
describe('review release inventory (dry run)', () => {
  it('requires explicit evidence, even for published status', () => {
    expect(inventory(bundle(), 'base')[0]).toMatchObject({
      eligible: false,
      reason: 'No explicit approval evidence',
      revision: 'base',
    });
  });
  it('requires the current digest and a reviewer/date/evidence record', () => {
    const row = inventory(bundle(), 'base')[0];
    if (row === undefined) throw new Error('test fixture missing');
    const approval = {
      key: row.key,
      digest: row.digest,
      reviewer: 'SME fixture',
      date: '2026-12-22',
      evidence: 'synthetic-only',
    };
    expect(inventory(bundle(), 'base', [approval])[0]?.eligible).toBe(true);
    expect(inventory(bundle(true), 'changed', [approval])[0]).toMatchObject({
      eligible: false,
      reason: 'Content or dependency changed since approval',
    });
    expect(inventory(bundle(), 'base', [{ ...approval, evidence: '' }])[0]?.eligible).toBe(false);
  });
});
