import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { describe, expect, it } from 'vitest';
import type { LoadedBlock, LoadedTopic } from '../content/types';
import { ageApplicabilityOf, blockAgeApplicability } from './applicability';

describe('C01 clinical age applicability', () => {
  const note = { id: 'n', type: 'note', tag: 'METH', text: 'Example' } as const;
  it('does not equate topic both with validated applicability', () => {
    expect(blockAgeApplicability({ population: 'adult' }, note)).toBe('adult');
    expect(blockAgeApplicability({ population: 'paediatric' }, note)).toBe('paediatric');
    expect(blockAgeApplicability({ population: 'both' }, note)).toBe('unknown');
    expect(blockAgeApplicability({ population: 'both' }, { ...note, ageApplicability: 'both' })).toBe('both');
  });
  it('derives scope from individual age metadata for mixed numeric reference blocks, not modality', () => {
    expect(ageApplicabilityOf([])).toBe('unknown');
    expect(ageApplicabilityOf(['adult', 'adult'])).toBe('adult');
    expect(ageApplicabilityOf(['paediatric'])).toBe('paediatric');
    expect(ageApplicabilityOf(['adult', 'paediatric'])).toBe('both');
    const block = {
      id: 'values',
      type: 'threshold-list',
      tag: 'CRIT',
      values: [{ population: { ageGroup: 'paediatric' }, technique: 'TEE' }],
    } as LoadedBlock;
    expect(blockAgeApplicability({ population: 'both' }, block)).toBe('paediatric');
  });
  it('declares clinical age scopes for every current algorithm and all mixed prose blocks', () => {
    const dir = join(import.meta.dirname, '../../content/topics');
    for (const f of readdirSync(dir).filter((file) => file.endsWith('.yaml'))) {
      const topic = parse(readFileSync(join(dir, f), 'utf8')) as LoadedTopic;
      for (const block of topic.blocks ?? []) {
        const scope = blockAgeApplicability(topic, block);
        const context = `${topic.id}/${block.id}`;
        expect(scope, context).not.toBe('unknown');
        if (block.type === 'algorithm-reference') {
          expect(block.ageApplicability, context).toBeDefined();
          expect(scope, context).toBe(topic.population);
        }
      }
    }
  });
});
