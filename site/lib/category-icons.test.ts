import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATEGORY_ICONS, FALLBACK_ICON, categoryIcon } from './category-icons';

const topicsDir = join(import.meta.dirname, '../../content/topics');
const rootIds = readdirSync(topicsDir)
  .filter((file) => file.endsWith('.yaml'))
  .map((file) => readFileSync(join(topicsDir, file), 'utf8'))
  .filter((yaml) => /^parent: null$/m.test(yaml))
  .map((yaml) => /^id: (.+)$/m.exec(yaml)?.[1]?.trim() ?? '');

describe('category pictograms (CH-110)', () => {
  it('finds the top-level categories in the content tree', () => {
    expect(rootIds.length).toBeGreaterThan(10);
  });

  it.each(rootIds)('has its own pictogram for %s', (id) => {
    expect(CATEGORY_ICONS[id]).toBeDefined();
    expect(categoryIcon(id)).not.toBe(FALLBACK_ICON);
  });

  it('falls back to a heart for a category without a pictogram', () => {
    expect(categoryIcon('new-category')).toBe(FALLBACK_ICON);
  });

  it('uses only drawing elements, no scripts, styles or links', () => {
    for (const markup of [...Object.values(CATEGORY_ICONS), FALLBACK_ICON]) {
      expect(markup).toMatch(/^<(path|circle|rect|ellipse|g)\b/);
      expect(markup).not.toMatch(/<(script|style|a|image|foreignObject)\b|\bon\w+=|style=|href=/i);
    }
  });
});
