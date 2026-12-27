/** Compact slots align with the existing ordered catalogue. No URLs, images or text from the
 * clinical articles are duplicated. The code-specific aliases disambiguate e.g. AR and MS. */
export type AtlasMethodSlot = [id: string, label: string, abbreviation: string, ...terms: string[]];
export type AtlasMethodSearch = AtlasMethodSlot[][];

const aliases: Record<string, string[]> = {
  'pressure-half-time': ['P1/2', 'P1/2t'],
  'mitral-mean-gradient': ['MV gradient', 'mean MV gradient', 'transmitral gradient'],
  'pulmonary-vein-d-deceleration-time': ['PV DT', 'D-wave DT'],
  'mitral-e-deceleration-time': ['mitral DT', 'E-wave DT'],
  'ar-jet-width-to-lvot-width': ['jet width', 'jet height ratio'],
  'pr-jet-width-to-annulus': ['jet width'],
  'pr-jet-width-percent-annulus': ['jet width'],
  'ar-jet-area-to-lvot-area': ['jet area'],
  'vena-contracta-width': ['VC'],
  ivrt: ['isovolumetric relaxation time'],
  spap: ['PASP'],
};
const contexts: Record<string, string> = { S15: 'MS', S23: 'AR', V10: 'PR', D02: 'PV' };

/** Join only the parameter belonging to this individual target. A sibling's abbreviations
 * and the glossary's general disease associations are not safe figure selectors. */
export function buildAtlasMethodSearch(
  rows: readonly { code: string }[],
  targets: readonly { code: string; id: string; label: string; parameter: string }[],
  parameters: ReadonlyMap<string, { name: string; abbreviation?: string }>,
): AtlasMethodSearch {
  return rows.map(({ code }) => {
    const slots: AtlasMethodSlot[] = [];
    for (const target of targets) {
      if (target.code !== code) continue;
      const { id, label, parameter } = target;
      const meta = parameters.get(parameter);
      const short = meta?.abbreviation ?? '';
      const terms = new Set(aliases[parameter] ?? []);
      if (meta && !label.toLowerCase().includes(meta.name.toLowerCase())) terms.add(meta.name);
      const context = contexts[code];
      if (context && short) terms.add(context + ' ' + short);
      // Both width targets have the same generic glossary name. Keep the valve
      // setting in the accessible link title as well as the article context.
      const prefix =
        parameter === 'ar-jet-width-to-lvot-width'
          ? code === 'V16'
            ? 'Native '
            : code === 'V22'
              ? 'Prosthetic '
              : ''
          : '';
      slots.push([id, prefix + label, short, ...terms]);
    }
    return slots;
  });
}

function clean(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[′’‘`]/g, "'")
    .replaceAll('⁄', '/')
    .replace(/[^\p{L}\d'/]+/gu, ' ')
    .replaceAll(' /', '/')
    .replaceAll('/ ', '/')
    .trim();
}
interface Hit {
  rank: number;
  method?: AtlasMethodSlot;
  alternatives?: AtlasMethodSlot[];
}

export function matchAtlasMethod(methods: AtlasMethodSlot[], title: string, query: string, articleRank: number): Hit {
  const q = clean(query);
  if (!q) return { rank: articleRank };
  const words = q.split(' ');
  // A clinical qualifier can come from the article. Measurement words must come
  // from the same target, otherwise “jet width” could match “jet geometry” + “VC width”.
  const article = clean(title)
    .split(' ')
    .filter((word) =>
      /^(rheumatic|aortic|mitral|pulmonary|tricuspid|regurgitation|stenosis|prosthesis|prosthetic|native|valve)$/.test(
        word,
      ),
    );
  const choices = methods.map((method) => {
    const terms = method.slice(1).map(clean);
    const tokens = terms.flatMap((s) => s.split(' '));
    // Preserve meaningful E vs e′, and avoid finding DT inside "width".
    const direct = (word: string) => tokens.some((t) => t === word || (word.length >= 3 && t.startsWith(word)));
    let rank = Infinity;
    if (terms.includes(q)) rank = 0;
    else if (words.every(direct)) rank = 1;
    else if (words.some(direct) && words.every((word) => direct(word) || article.includes(word))) rank = 2;
    return { method, rank };
  });
  const best = Math.min(...choices.map((m) => m.rank));
  const top = choices.filter((m) => m.rank === best);
  if (Number.isFinite(best) && top.length === 1 && top[0]) return top[0];
  if (top[0] && (best === 0 || (best === 1 && words.length > 1))) {
    return { ...top[0], alternatives: top.slice(1).map((hit) => hit.method) };
  }
  // Broad searches should still open the whole article. Never pick an arbitrary panel on a tie.
  return { rank: Math.min(best, q === 'dt' ? Infinity : articleRank) };
}
