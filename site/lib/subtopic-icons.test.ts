// @vitest-environment jsdom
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
    expect(directories).toHaveLength(31);
    expect([...SUBTOPIC_PARENTS].sort()).toEqual(directories.map(({ parent }) => parent.id).sort());
    const childIds = directories.flatMap(({ children }) => children.map(({ id }) => id));
    expect(childIds).toHaveLength(165);
    expect(new Set(childIds).size).toBe(165);
    expect([...SUBTOPIC_ART.keys()].sort()).toEqual(childIds.sort());
    expect(new Set(SUBTOPIC_ART.values()).size).toBe(74);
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

  it('preserves the three deployed pilot drawings byte for byte', () => {
    expect(SUBTOPIC_ART.get('endocarditis-diagnostic-criteria')).toBe(
      '<rect x="9" y="6" width="30" height="36" rx="4"/><path d="M22 16h10m-10 8h10m-10 8h10M16 16h.1M16 24h.1M16 32h.1"/>',
    );
    expect(SUBTOPIC_ART.get('endocarditis-surgical-thresholds')).toBe(
      '<path d="m6 33 14-14 9 9-7 7Q15 42 5 41Z"/><path d="m23 22 16-16a3 3 0 0 1 4 4L27 26M11 37l9-9"/>',
    );
    expect(SUBTOPIC_ART.get('endocarditis-tte-tee-indications')).toBe(
      '<path class="ci-soft" d="M24 7 4 34a32 32 0 0 0 40 0Z"/><path d="M16 24a14 14 0 0 0 16 0M11 30a22 22 0 0 0 26 0"/>',
    );
  });

  it('accepts only static, literal SVG geometry with a fixed attribute allowlist', () => {
    const allowed = new Map([
      ['path', new Set(['d', 'class'])],
      ['circle', new Set(['cx', 'cy', 'r', 'class'])],
      ['rect', new Set(['x', 'y', 'width', 'height', 'rx', 'class'])],
    ]);
    for (const art of new Set(SUBTOPIC_ART.values())) {
      const svg = new DOMParser().parseFromString(
        `<svg xmlns="http://www.w3.org/2000/svg">${art}</svg>`,
        'image/svg+xml',
      );
      expect(svg.documentElement.localName).toBe('svg');
      const elements = [...svg.documentElement.children];
      expect(elements.length).toBeGreaterThan(0);
      for (const element of elements) {
        const attrs = allowed.get(element.localName);
        expect(attrs).toBeDefined();
        expect(element.children.length).toBe(0);
        expect(element.textContent).toBe('');
        for (const attr of Array.from(element.attributes)) {
          expect(attrs?.has(attr.name)).toBe(true);
          if (attr.name === 'class') expect(attr.value).toBe('ci-soft');
          else if (attr.name === 'd') expect(attr.value).toMatch(/^[MmZzLlHhVvCcSsQqTtAa0-9. ,+-]+$/);
          else expect(attr.value).toMatch(/^\d+(?:\.\d+)?$/);
        }
      }
    }
  });
});
