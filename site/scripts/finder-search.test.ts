// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { FinderModel } from './finder-model';

const model: FinderModel = {
  id: 'm',
  href: 'models/m/',
  position: 'mitral',
  type: 'mechanical',
  manufacturer: 'St. Jude Medical',
  displayName: 'Test model',
  aliases: ['Test model'],
  rows: [
    { anchor: 'size-23', displaySize: '23 mm', indexedSizeMm: '23', evidenceRefs: ['Paper A'] },
    { anchor: 'size-25-early', displaySize: '25 mm', indexedSizeMm: '25', setting: 'Early', evidenceRefs: ['Paper A'] },
    { anchor: 'size-25-late', displaySize: '25 mm', indexedSizeMm: '25', setting: 'Late', evidenceRefs: ['Paper B'] },
  ],
};
const load = vi.fn<() => Promise<FinderModel[]>>();
vi.mock('./finder-index', () => ({
  isAdultCatalogue: () => document.documentElement.dataset.ageGroup === 'adult',
  loadFinderIndex: () => load(),
}));
beforeEach(() => {
  load.mockReset();
  load.mockResolvedValue([model]);
  document.documentElement.dataset.ageGroup = 'adult';
  document.documentElement.dataset.base = '/preview/';
});
describe('global finder search adapter', () => {
  it('does not request the index for unavailable scope or punctuation', async () => {
    const { findCatalogueSearchItems: find } = await import('./finder-search');
    expect(await find('---')).toEqual([]);
    document.documentElement.dataset.ageGroup = 'unknown';
    expect(await find('Test model 23')).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });
  it('rechecks age scope after loading and propagates errors for recovery UI', async () => {
    const { findCatalogueSearchItems: find } = await import('./finder-search');
    load.mockImplementationOnce(() => {
      document.documentElement.dataset.ageGroup = 'paediatric';
      return Promise.resolve([model]);
    });
    expect(await find('Test model')).toEqual([]);
    document.documentElement.dataset.ageGroup = 'adult';
    load.mockRejectedValueOnce(new Error('Offline'));
    await expect(find('Test model')).rejects.toThrow('Offline');
  });
  it('gives exact links and visits with source context; missing rows stay model-only', async () => {
    const { findCatalogueSearchItems: find } = await import('./finder-search');
    expect(await find('Test model 23')).toEqual([
      {
        title: 'Test model',
        context: 'Mitral · Mechanical · St. Jude Medical',
        sources: 'Paper A',
        url: '/preview/models/m/#size-23',
        size: '23 mm row',
      },
    ]);
    expect((await find('Test model 25')).map((item) => item.size)).toEqual(['25 mm · Early', '25 mm · Late']);
    expect((await find('Test model 24'))[0]?.size).toContain('No 24 mm row');
    expect((await find('Test model'))[0]?.size).toBe('');
    expect((await find('SJM 23'))[0]?.url).toBe('/preview/models/m/#size-23');
    expect(await find('23')).toEqual([]);
    expect(await find('nonsense')).toEqual([]);
    delete document.documentElement.dataset.base;
    expect((await find('Test model 23'))[0]?.url).toBe('/models/m/#size-23');
  });
});
