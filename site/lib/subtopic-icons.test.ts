// @vitest-environment jsdom
import { createHash } from 'node:crypto';
import { CATEGORY_ICONS, FALLBACK_ICON, SECTION_ICONS, navigationIcon } from './category-icons';
import { describe, expect, it } from 'vitest';
import { getContent } from './content';
import { SUBTOPIC_ART, SUBTOPIC_PARENTS, shouldIllustrateSubtopics } from './subtopic-icons';

// Derive the entire expected inventory from navigation, not from the artwork allowlist.
const { navigation } = getContent();
const directories = navigation.visibleNodes().flatMap((parent) => {
  const children = navigation.visibleChildren(parent.id);
  return children.length === 0 ? [] : [{ parent, children }];
});
const pilot = navigation.visibleChildren('infective-endocarditis');

describe('subtopic pictogram rollout (CH-147)', () => {
  it('covers exactly every primary directory and direct destination including all populations', () => {
    expect(directories).toHaveLength(32);
    expect([...SUBTOPIC_PARENTS].sort()).toEqual(directories.map(({ parent }) => parent.id).sort());
    const childIds = directories.flatMap(({ children }) => children.map(({ id }) => id));
    expect(childIds).toHaveLength(179);
    expect(new Set(childIds).size).toBe(179);
    expect([...SUBTOPIC_ART.keys()].sort()).toEqual(childIds.sort());
    expect(new Set(SUBTOPIC_ART.values()).size).toBe(179);
  });

  it.each(directories)('enables a complete and distinguishable sibling set for $parent.id', ({ parent, children }) => {
    expect(SUBTOPIC_PARENTS.has(parent.id)).toBe(true);
    expect(shouldIllustrateSubtopics(children, true, false)).toBe(true);
    const drawings = children.map(({ id }) => SUBTOPIC_ART.get(id));
    expect(drawings.every((drawing) => drawing !== undefined)).toBe(true);
    expect(new Set(drawings).size).toBe(children.length);
    expect(shouldIllustrateSubtopics([...children].reverse(), true, false)).toBe(true);
    expect([...children].reverse().map(({ id }) => SUBTOPIC_ART.get(id))).toEqual([...drawings].reverse());
    const incomplete = new Map(SUBTOPIC_ART);
    const first = children[0];
    if (first === undefined) throw new Error('Empty directory fixture');
    incomplete.delete(first.id);
    expect(shouldIllustrateSubtopics(children, true, false, incomplete)).toBe(false);
  });

  it('falls back for an unknown child, disabled directory, empty or cross-category list', () => {
    expect(pilot).toHaveLength(3);
    expect(shouldIllustrateSubtopics([...pilot, { id: 'new-child' }], true, false)).toBe(false);
    expect(shouldIllustrateSubtopics(pilot, false, false)).toBe(false);
    expect(shouldIllustrateSubtopics([], true, false)).toBe(false);
    expect(shouldIllustrateSubtopics(pilot, true, true)).toBe(false);
  });

  it('pins the exact approved drawing for each of the 206 destination IDs', () => {
    const ids = [...Object.keys(SECTION_ICONS), ...Object.keys(CATEGORY_ICONS), ...SUBTOPIC_ART.keys()];
    expect(Object.keys(SECTION_ICONS)).toHaveLength(10);
    expect(Object.keys(CATEGORY_ICONS)).toHaveLength(17);
    expect(new Set(ids).size).toBe(206);
    const art = ids.map(navigationIcon);
    expect(new Set(art).size).toBe(206);
    expect(new Set(art.map((svg) => svg.replaceAll(/#[a-f0-9]{6}/gi, '_'))).size).toBe(206);
    // Sorted, tab-separated ID and literal SVG, one LF per record. Refresh only after artwork review.
    const canonical = ids
      .sort()
      .map((id) => `${id}\t${navigationIcon(id)}\n`)
      .join('');
    expect(createHash('sha256').update(canonical).digest('hex')).toBe(
      'dcf8473085d283294f394de24ce4a653a7f230473ffe0c8a91c80b43be62475f',
    );
    expect(navigationIcon('constructor')).toBe(FALLBACK_ICON);
    expect(navigationIcon('__proto__')).toBe(FALLBACK_ICON);
  });

  it('accepts only static SVG geometry, literal paint and numeric transforms in every drawing', () => {
    const paint = ['stroke', 'stroke-width', 'fill', 'fill-opacity'];
    const allowed = new Map([
      ['path', new Set(['d', ...paint])],
      ['circle', new Set(['cx', 'cy', 'r', ...paint])],
      ['rect', new Set(['x', 'y', 'width', 'height', 'rx', ...paint])],
      ['ellipse', new Set(['cx', 'cy', 'rx', 'ry', ...paint])],
      ['g', new Set(['transform'])],
    ]);
    const all = [
      ...Object.values(SECTION_ICONS),
      ...Object.values(CATEGORY_ICONS),
      ...SUBTOPIC_ART.values(),
      FALLBACK_ICON,
    ];
    const parser = new DOMParser();
    for (const art of all) {
      expect(art).not.toMatch(/<[\s!?]|&/);
      const svg = parser.parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${art}</svg>`, 'image/svg+xml');
      expect(svg.documentElement.localName).toBe('svg');
      expect(svg.documentElement.textContent).toBe('');
      const elements = [...svg.documentElement.querySelectorAll('*')];
      expect(elements.length).toBeGreaterThan(0);
      for (const el of elements) {
        const attrs = allowed.get(el.localName);
        expect(attrs).toBeDefined();
        if (el.localName !== 'g') expect(el.children).toHaveLength(0);
        for (const attr of Array.from(el.attributes)) {
          expect(attrs?.has(attr.name)).toBe(true);
          if (attr.name === 'd') expect(attr.value).toMatch(/^[MmZzLlHhVvCcSsQqTtAa0-9. ,+-]+$/);
          else if (attr.name === 'stroke' || attr.name === 'fill')
            expect(attr.value).toMatch(/^(?:none|#[a-fA-F0-9]{6})$/);
          else if (attr.name === 'transform')
            expect(attr.value).toMatch(/^(?:(?:translate|scale|rotate)\([-0-9. ,]+\) *)+$/);
          else expect(attr.value).toMatch(/^-?(?:\d+(?:\.\d+)?|\.\d+)$/);
        }
      }
    }
  });
});
