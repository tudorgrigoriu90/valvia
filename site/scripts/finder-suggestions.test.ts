import { describe, expect, it } from 'vitest';
import { getFinderIndex } from '../lib/finder';
import { suggestModels } from './finder-suggestions';
import { matchFinder } from './finder-model';
const models = getFinderIndex().models;
const names = (q: string) => suggestModels(q, {}, models).map((x) => x.model.id);
describe('predictive discovery is separate from exact clinical lookup', () => {
  it('starts on two characters and keeps distinct models and longer candidates', () => {
    expect(names('m')).toEqual([]);
    expect(names('mag')).toEqual(
      expect.arrayContaining(['aortic-edwards-magna-3000tfx', 'aortic-edwards-magna-ease-3300tfx']),
    );
    for (const q of ['magna e', 'MAGNA-E', 'ce magna ea', '3300'])
      expect(names(q)).toContain('aortic-edwards-magna-ease-3300tfx');
    expect(names('sap')).toContain('aortic-sapien-3');
    expect(names('sapien')).toContain('aortic-sapien-3');
    expect(names('mos')).toEqual(
      expect.arrayContaining(['aortic-medtronic-mosaic', 'mitral-medtronic-mosaic', 'tricuspid-medtronic-mosaic']),
    );
    expect(names('han').length).toBeGreaterThan(1);
    expect(names('23')).toEqual([]);
    expect(names('AS')).toEqual([]);
    expect(names('MR')).toEqual([]);
    expect(matchFinder(models, 'mag').some((m) => m.named)).toBe(false);
  });
  it('respects precise qualifiers, including generation, manufacturer and exact size', () => {
    const mitral = suggestModels('mitral Mosaic 25 mm', { manufacturer: 'Medtronic' }, models);
    expect(mitral.map((x) => x.model.id)).toEqual(['mitral-medtronic-mosaic']);
    expect(suggestModels('mitral Mosaic 25 mm', { manufacturer: 'Edwards' }, models)).toEqual([]);
    const magna = suggestModels('Magna Ease 23', {}, models).find(
      (x) => x.model.id === 'aortic-edwards-magna-ease-3300tfx',
    );
    expect(magna?.match.rows).toHaveLength(3);
    expect(suggestModels('Magna Ease 22', {}, models)).toEqual([]);
    expect(suggestModels('Magna Ease 23', { size: '25' }, models)).toEqual([]);
    expect(
      suggestModels('SAPIEN 3 26', {}, models).every(
        (x) => x.model.displayName.includes('SAPIEN 3') && x.match.requestedSize === '26',
      ),
    ).toBe(true);
  });
  it('uses original offsets and deterministic unique capped IDs', () => {
    const candidate = suggestModels('CE magna ea', {}, models)[0];
    expect(candidate?.matchText.slice(candidate.start, candidate.end).toLowerCase()).toContain('magna ea');
    const results = suggestModels('medtronic', {}, models);
    expect(results.length).toBeLessThanOrEqual(6);
    expect(new Set(results.map((x) => x.model.id)).size).toBe(results.length);
    expect(suggestModels('medtronic', {}, models)).toEqual(results);
  });
});
