import { describe, expect, it } from 'vitest';
import { getContent } from './content';
import { SUBTOPIC_ART, SUBTOPIC_PILOT_PARENT, shouldIllustrateSubtopics } from './subtopic-icons';

describe('subtopic pictogram pilot (CH-146)', () => {
  const { navigation } = getContent();
  const children = navigation.visibleChildren(SUBTOPIC_PILOT_PARENT);

  it('covers exactly every existing visible direct child, and flags an added sibling without artwork', () => {
    // Future visible siblings must be given art (or the explicit pilot opt-in removed).
    expect(children.map((topic) => topic.id).sort()).toEqual([...SUBTOPIC_ART.keys()].sort());
    expect(children).toHaveLength(3);
    expect(shouldIllustrateSubtopics(children, true, false)).toBe(true);
    expect(shouldIllustrateSubtopics([...children, { id: 'new-child' }], true, false)).toBe(false);
  });

  it('uses stable IDs rather than position, and opts out all siblings if an entry is missing', () => {
    expect(shouldIllustrateSubtopics([...children].reverse(), true, false)).toBe(true);
    const incomplete = new Map(SUBTOPIC_ART);
    incomplete.delete('endocarditis-tte-tee-indications');
    expect(shouldIllustrateSubtopics(children, true, false, incomplete)).toBe(false);
  });

  it('does not illustrate non-opted-in, empty or cross-category lists', () => {
    expect(shouldIllustrateSubtopics(children, false, false)).toBe(false);
    expect(shouldIllustrateSubtopics([], true, false)).toBe(false);
    expect(shouldIllustrateSubtopics(children, true, true)).toBe(false);
  });

  it('contains three distinct, literal decorative drawings without external content', () => {
    expect(new Set(SUBTOPIC_ART.values()).size).toBe(3);
    for (const art of SUBTOPIC_ART.values()) {
      expect(art).toMatch(/^<(?:path|rect)\b/);
      expect(art).not.toMatch(/<(?:script|style|a|image|foreignObject)\b|\bon\w+=|style=|href=/i);
    }
  });
});
