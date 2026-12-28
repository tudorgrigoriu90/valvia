// Trusted, reviewed SVG fragments, rendered at build time only. The title is the accessible name.
import drawings from './approved-pictograms.json' with { type: 'json' };
import { SUBTOPIC_ART } from './subtopic-icons';

export const CATEGORY_ICONS: Readonly<Record<string, string>> = drawings.categories;
export const SECTION_ICONS: Readonly<Record<string, string>> = drawings.sections;

// Reserved for future destinations. All current entries have dedicated art.
export const FALLBACK_ICON =
  '<path fill="#FFBCA3" d="M32 56C19 46 5 35 5 21C5 5 23 3 32 16C41 3 59 5 59 21C59 35 45 46 32 56Z"/>';

export function categoryIcon(id: string): string {
  return Object.hasOwn(CATEGORY_ICONS, id) ? (CATEGORY_ICONS[id] ?? FALLBACK_ICON) : FALLBACK_ICON;
}

export function navigationIcon(id: string): string {
  if (Object.hasOwn(SECTION_ICONS, id)) return SECTION_ICONS[id] ?? FALLBACK_ICON;
  return SUBTOPIC_ART.get(id) ?? categoryIcon(id);
}
