import type { InteractionDraft } from './manuscript';
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { digestEducational, verifyEducational, SOURCE_REGISTER, projectEducational } from './educational-draft';
import { allCataloguePairs, catalogueKey, parseSelection, setSelection } from './catalogue';
const artifact = JSON.parse(readFileSync('release/interaction-draft/manifest.json', 'utf8')) as unknown;
const seal = verifyEducational(artifact);
const { cards, shared } = seal.payload;
const pair = (id: string) => {
  const c = cards.find((a) => a.id === id);
  if (!c) throw new Error('Missing fixture');
  return c;
};
const text = (id: string) => JSON.stringify(pair(id));
const sharedText = JSON.stringify(shared);
describe('educational interaction projection and original manuscript acceptance cases', () => {
  it('covers exactly 28 unique pair IDs, 56 separate directions and 29 diagrams without private payload', () => {
    expect(cards.map((c) => c.key).sort()).toEqual(
      allCataloguePairs()
        .map((p) => catalogueKey(...p))
        .sort(),
    );
    expect(cards.flatMap((c) => c.directions)).toHaveLength(56);
    expect(cards.reduce((n, c) => n + c.extraDiagrams.length + 1, 0)).toBe(29);
    expect(seal.payload.clinicalReviewed).toBe(false);
    expect(JSON.stringify(artifact)).not.toMatch(
      /drive\.google\.com|chatgpt\.com|sourceLines|publication.*withheld|reviewer|\.valvia-reports|```mermaid|fixtureId/,
    );
  });
  it('F01/06/09/18/25: canonical pairs are order-independent and retain all distinct combinations', () => {
    expect(parseSelection(new URLSearchParams('lesions=MR,AS,MR'))).toEqual(
      parseSelection(new URLSearchParams('lesions=AS,MR')),
    );
    expect(allCataloguePairs(['AS', 'AR', 'MR']).map((p) => catalogueKey(...p))).toEqual(['AS+AR', 'AS+MR', 'AR+MR']);
    expect(allCataloguePairs(['TS', 'PR', 'TR']).map((p) => catalogueKey(...p))).toEqual(['TS+TR', 'TS+PR', 'TR+PR']);
    expect(parseSelection(new URLSearchParams('lesions=AS')).pair).toBeUndefined();
    expect(parseSelection(new URLSearchParams('lesions=unknown')).error).toBeTruthy();
    expect(allCataloguePairs()).toHaveLength(28);
    for (const c of cards) {
      const [a, b] = c.key.split('+');
      if (!a || !b) throw new Error('Missing fixture');
      expect(parseSelection(new URLSearchParams('lesions=' + a + ',' + b)).pair).toEqual(
        parseSelection(new URLSearchParams('lesions=' + b + ',' + a)).pair,
      );
      expect(c.comparison.paths.map((p) => p.id)).toEqual(['A', 'B']);
    }
  });
  it('F02/03/04/14: retains source-specific low-flow, PHT, planimetry, timing and rhythm caveats', () => {
    expect(text('VI02')).toMatch(/PHT|pressure half-time/i);
    expect(text('VI02')).toMatch(/flow/i);
    expect(text('VI04')).toMatch(/planimetry/i);
    expect(text('VI04')).toMatch(/pressure half-time|PHT/i);
    expect(text('VI10')).toMatch(/planimetry|shadow/i);
    expect(sharedText).toMatch(/rate and rhythm/i);
    expect(text('VI01')).toMatch(/MR (?:envelope|contamination)|timing against ejection/i);
  });
  it('F05/07/08/19–24/27–28: fixed numbers and condition-dependent direction remain distinct', () => {
    expect(sharedText).toContain('30/105');
    expect(sharedText).toContain('55');
    expect(sharedText).toContain('Ao_reverse');
    expect(text('VI05')).toContain('24.75 mmHg');
    expect(text('VI05')).toContain('24.8 mmHg');
    expect(pair('VI05').extraDiagrams).toHaveLength(1);
    expect(text('VI05')).toMatch(/severe-TR pressure caveat/);
    expect(text('VI13')).toMatch(/RVSP|RV pressure/);
    expect(text('VI13')).toMatch(/PASP|PA pressure/);
    expect(text('VI23')).toMatch(/normal|maintained/i);
    expect(text('VI22')).toMatch(/RV pressure|RVSP/i);
    expect(text('VI17')).toMatch(/flow/i);
    expect(text('VI24')).toMatch(/30 mL/);
    expect(text('VI24')).toMatch(/zero|0 mL/i);
    expect(pair('VI25').directions.find((d) => d.target === 'PR')?.qualification).toBe('[A]');
    expect(pair('VI25').directions.find((d) => d.target === 'MS')?.qualification).not.toContain('A');
    expect(text('VI25')).toMatch(/Table 17, rows MS and PR/);
    expect(text('VI27')).toMatch(/flow/i);
  });
  it('F10–13: guideline context editorial only, with distinct comparator and unknown symptoms caveat', () => {
    expect(sharedText).toContain('Mean aortic gradient ≥40 mmHg');
    expect(sharedText).toContain('Vmax ≥4.0 m/s');
    expect(sharedText).toContain('LVEF <50%');
    expect(sharedText).toContain('Unknown symptoms are not equivalent');
    expect(sharedText).toContain('Do not substitute mean gradient for velocity');
    expect(sharedText).toContain('Recommendation Table 12');
    expect(SOURCE_REGISTER.G.locator).toContain('diagnostic Table 9');
  });
  it('F16: mismatched digest, removed direction or invalid source mapping fail closed', () => {
    const changed = structuredClone(seal);
    const first = changed.payload.cards[0];
    if (!first) throw new Error('Missing fixture');
    first.directions.pop();
    expect(() => verifyEducational(changed)).toThrow();
    changed.digest = digestEducational(changed.payload);
    expect(() => verifyEducational(changed)).toThrow();
    const removed = structuredClone(seal);
    const removedFirst = removed.payload.cards[0];
    if (!removedFirst) throw new Error('Missing fixture');
    removedFirst.sourceKeys = [];
    removed.digest = digestEducational(removed.payload);
    expect(() => verifyEducational(removed)).toThrow();
  });
  it('F29: new active selection clears legacy direction focus', () => {
    const initial = parseSelection(new URLSearchParams('target=AS&coexisting=TR'));
    expect(initial.target).toBe('AS');
    expect(setSelection(initial, ['AS', 'MR']).target).toBeUndefined();
  });
});

it('projection omits raw manuscript, internal metadata, copied source links and unselected sections', () => {
  const synthetic = {
    schemaVersion: 2,
    sourceDigest: 'x',
    review: 'draft',
    publication: 'withheld',
    counts: { pairs: 28, directions: 56, diagrams: 29, fixtures: 30 },
    fixtures: [],
    records: cards.map((c) => ({
      id: c.id,
      key: c.key,
      heading: c.heading,
      title: c.title,
      comparison: c.comparison,
      extraDiagrams: c.extraDiagrams,
      details: c.details,
      directions: c.directions.map((d) => ({
        modifier: d.modifier,
        target: d.target,
        qualification: d.qualification,
        text: 'Example, not a result. [G Table 9, A VII.B]',
        review: 'draft',
      })),
      body: `### ${c.heading}\n**${c.title}**\n**Explanation** — Conditional. [G Table 9, A VII.B]\nSources — [ASE](https://doi.org/10.1016/j.echo.2017.01.007)\n\n[All pairs](#pair-index)`,
      sourceLines: [1, 2],
      review: 'draft',
      publication: 'withheld',
    })),
    sharedSections: ['2. Shared', '3. Methods', '4. Checks', '5. Flow', '6. Context', 'Implementation', 'Sources'].map(
      (heading) => ({
        heading,
        text: '## Context\n| Evidence | Claim |\n|---|---|\n| G Table 9 | Conditional |\n\n- A fact [G Table 9].',
      }),
    ),
  } as unknown as InteractionDraft;
  const out = projectEducational(synthetic, seal.payload.baseline);
  expect(out.payload.cards).toHaveLength(28);
  expect(out.payload.shared).toHaveLength(5);
  expect(out.payload.cards[0]?.sourceKeys).toContain('G');
  expect(out.payload.cards[0]?.sourceKeys).not.toContain('B');
  expect(JSON.stringify(out)).not.toContain('sourceLines');
  const bad = structuredClone(synthetic);
  const first = bad.records[0];
  if (!first) throw new Error('Bad fixture');
  first.body = 'No evidence';
  expect(() => projectEducational(bad, seal.payload.baseline)).toThrow('Missing source mapping');
  const badLink = structuredClone(synthetic);
  const record = badLink.records[0];
  if (!record) throw new Error('Bad fixture');
  record.body += '\n[unverified](https://example.com/)';
  expect(() => projectEducational(badLink, seal.payload.baseline)).toThrow('Unapproved external citation');
});
