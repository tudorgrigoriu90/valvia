import { beforeAll, describe, expect, it } from 'vitest';
import { buildAtlasMethodSearch, matchAtlasMethod } from './atlas-method-search';
import { getContent } from './content';
import { methodTargets } from './method-targets';
import { approvedAtlas, atlasIndex } from './tte-atlas';

describe.runIf(approvedAtlas())('approved Atlas method search', () => {
  beforeAll(() => {
    methodTargets();
  }, 45000);
  function catalogue() {
    const rows = atlasIndex();
    const methods = buildAtlasMethodSearch(rows, methodTargets(), getContent().bundle.parameters);
    return (query: string) =>
      rows.flatMap(({ title }, index) => {
        const match = matchAtlasMethod(methods[index] ?? [], title, query, Infinity);
        return match.method ? [match.method, ...(match.alternatives ?? [])].map(([id]) => id) : [];
      });
  }

  it('resolves shared names to the proper measurement for each clinical setting', () => {
    const hits = catalogue();
    for (const q of ['PHT', 'P1/2', 'P½', 'P1 / 2', 'P1\t⁄\t2', 'pressure half time']) {
      expect(hits(q)).toEqual(['mitral-pressure-half-time', 'ar-pressure-half-time', 'pr-pressure-half-time']);
    }
    expect(hits('PHT MS')).toEqual(['mitral-pressure-half-time']);
    expect(hits('AR PHT')).toEqual(['ar-pressure-half-time']);
    expect(hits('PR PHT')).toEqual(['pr-pressure-half-time']);
    expect(hits('sPAP')).toContain('estimated-spap');
    expect(hits('PASP')).toContain('estimated-spap');
    expect(hits('MV gradient')).toContain('mitral-mean-gradient');
    expect(hits('IVRT')).toContain('lv-ivrt');
    expect(hits('DT')).toContain('mitral-e-deceleration');
    expect(hits('DT').some((id) => id.includes('width'))).toBe(false);
  });

  it('keeps neighbouring geometry targets and native/prosthetic settings separate', () => {
    const hits = catalogue();
    const widths = hits('jet width');
    expect(widths).toContain('ar-jet-width-lvot');
    expect(widths.every((id) => id.includes('jet-width'))).toBe(true);
    expect(hits('jet area')).toContain('ar-jet-area-lvot');
    expect(hits('VCW')).toEqual(
      expect.arrayContaining(['ar-vena-contracta', 'mitral-teer-vena-contracta', 'tricuspid-teer-vena-contracta']),
    );
    expect(hits('VCW')).not.toContain('ar-jet-width-lvot');
  });
});
