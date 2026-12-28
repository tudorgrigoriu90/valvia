/** Build-time join. A reference URL names the occurrence and the precise teaching example separately. */
import { withBase } from '../../core/site/base-path';
import { getContent } from './content';
import { methodOccurrences, methodsForOccurrence } from './method-coverage';
import { targetFor, type MethodTarget } from './method-targets';
import { approvedAtlas, atlasEntry, atlasFigures, atlasIndex, atlasPayloadDigest, atlasReturns } from './tte-atlas';

export interface Guide {
  target: MethodTarget;
  title: string;
  articleTitle?: string;
  type: string;
  url: string;
  file: string;
  digest: string;
  acquire: string;
  measure: string;
  check: string;
  formula: string;
  context: string;
  glossary: string;
  synonyms: string;
  companion?: MethodTarget;
}

const cache = new Map<string, { article: ReturnType<typeof atlasEntry>; digest: string }>();
function content(code: string, base: string) {
  const key = base + '#' + code;
  const previous = cache.get(key);
  if (previous) return previous;
  const article = atlasEntry(code, base);
  const digest = article.template ? '' : atlasPayloadDigest(atlasFigures(code, base));
  const result = { article, digest };
  cache.set(key, result);
  return result;
}

function pick<T>(lines: T[], indexes: number[] | undefined, limit: number) {
  return (indexes ?? lines.map((_, i) => i)).slice(0, limit).flatMap((i) => (lines[i] === undefined ? [] : [lines[i]]));
}

export function contextNote(block: string, code: string) {
  if (block !== 'af') return '';
  if (code === 'M06')
    return 'Sinus rhythm illustrates the landmarks. The AF deceleration time criterion applies with depressed LVEF.';
  if (code === 'D06') return 'Use the atrial fibrillation guidance for beat selection and interpretation.';
  if (['S09', 'D02', 'D01', 'S04'].includes(code))
    return 'Sinus rhythm illustrates the landmarks. This example does not show atrial fibrillation.';
  return '';
}

export function guidesFor(topic: string, block: string, anchor: string, parameter: string, base: string): Guide[] {
  if (!approvedAtlas()) return [];
  const glossary = getContent().bundle.parameters.get(parameter);
  const key = [topic, block, anchor].join('/');
  if (methodOccurrences().find((o) => o.key === key)?.parameter !== parameter) return [];
  return methodsForOccurrence(topic, block, anchor).map((code) => {
    const target = targetFor(code, parameter, topic);
    if (!target) throw new Error('Missing Atlas method for ' + key + ' ' + parameter + ' ' + code);
    const { article: e, digest } = content(code, base);
    const view = e.template ? undefined : e.art[target.view ?? e.firstView ?? 0];
    const location = target.noAcquisition ? '3D worked example' : (view?.title ?? '');
    const companion = code === 'R09' && target.parameter !== 'rap' ? targetFor('R09', 'rap') : undefined;
    const type = [e.tech, location].filter(Boolean).join(' · ');
    const title = target.label;
    const check =
      code === 'R09' && parameter === 'spap'
        ? (e.measure[2] ?? '')
        : pick(e.template ? [] : e.checks, target.checks, 1).join(' ');
    return {
      target,
      title,
      articleTitle: e.title,
      type,
      url: withBase(base, e.route) + '?from=' + encodeURIComponent(key) + '&method=' + encodeURIComponent(target.id),
      file: withBase(base, 'atlas-assets/' + code + (e.template ? '.html' : '.json')),
      digest,
      acquire: pick(e.template ? [] : e.acquire, target.acquire, 1)
        .map((pair) => pair[1])
        .join(' '),
      measure: pick(
        e.template ? [] : e.measure,
        // Each FAC image already supplies the phase-specific contour instruction.
        code === 'M04' && parameter === 'rv-fractional-area-change' ? [1] : target.measure,
        code === 'R09' ? 2 : (target.measure?.length ?? 2),
      ).join(' '),
      check,
      formula: target.suppressFormula
        ? ''
        : code === 'V16'
          ? (e.formula?.split('. ')[target.slot === 'signal' ? 1 : 0] ?? '')
          : (e.formula ?? ''),
      context: contextNote(block, code),
      glossary: withBase(base, 'reference-and-methodology/abbreviations-and-glossary/') + '#g-' + parameter,
      synonyms: parameter === 'pressure-half-time' ? 'P1/2' : (glossary?.synonyms?.slice(0, 2).join(' · ') ?? ''),
      ...(companion ? { companion } : {}),
    };
  });
}

export function returnRows(code: string) {
  if (!approvedAtlas()) return [];
  return methodOccurrences()
    .filter((o) => o.codes.includes(code))
    .map((o) => {
      const target = targetFor(code, o.parameter, o.topic);
      if (!target) throw new Error('Missing Atlas return for ' + code + ' ' + o.key);
      return {
        key: o.key,
        href: '/' + o.path.replace(/^\/+/, '').replace(/\/?$/, '/') + '#' + o.anchor,
        label: [o.title, o.heading, o.label].join(' · '),
        id: target.id,
        context: contextNote(o.block, code),
      };
    });
}

// Preserve original article-level relations separately when the article cannot teach that exact row.
export function contextualArticles(topic: string) {
  if (!approvedAtlas()) return [];
  const rows = methodOccurrences().filter((o) => o.topic === topic);
  const direct = new Set(rows.flatMap((o) => o.codes));
  const supplementary = rows.flatMap((o) => atlasReturns(topic, o.anchor)).filter((r) => !direct.has(r.code));
  const included = new Set([...atlasReturns(topic), ...supplementary].map((r) => r.code));
  return atlasIndex().filter((r) => included.has(r.code));
}
