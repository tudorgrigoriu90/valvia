/** Link and anchor extraction for Markdown and HTML (CH-2). Pure functions, no I/O. */

import { nextBracketSpan } from '../../core/bracket-spans';

export interface ExtractedLink {
  target: string;
  line: number;
}

const FENCE = /^\s{0,3}(```|~~~)/;
const REFERENCE_DEFINITION = /^\s{0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/;

/** Yields the lines of a Markdown document that are outside fenced code blocks, with 1-based numbers. */
function* proseLines(markdown: string): Generator<{ text: string; line: number }> {
  let inFence = false;
  const lines = markdown.split('\n');
  for (const [index, text] of lines.entries()) {
    if (FENCE.test(text)) {
      inFence = !inFence;
      continue;
    }
    if (!inFence) yield { text, line: index + 1 };
  }
}

const stripInlineCode = (text: string): string => text.replace(/`[^`]*`/g, (code) => ' '.repeat(code.length));
const unwrapAngle = (target: string): string =>
  target.startsWith('<') && target.endsWith('>') ? target.slice(1, -1) : target;

/** Cached forward lookahead. Repeated malformed candidates share the same next delimiter. */
function lookahead(text: string, predicate: (character: string) => boolean) {
  let previous = -1;
  let stop = -1;
  return (start: number): number => {
    if (start >= previous && start <= stop) return stop;
    previous = start;
    stop = start;
    while (stop < text.length && !predicate(text[stop] ?? '')) stop++;
    return stop;
  };
}

function markdownTargets(prose: string): string[] {
  const ws = (c: string) => /\s/.test(c);
  const nonspace = lookahead(prose, (c) => !ws(c));
  const destinationEnd = lookahead(prose, (c) => ws(c) || c === ')');
  const angleEnd = lookahead(prose, (c) => c === '>');
  const doubleEnd = lookahead(prose, (c) => c === '"');
  const singleEnd = lookahead(prose, (c) => c === "'");
  function closing(end: number): number | undefined {
    const next = nonspace(end);
    if (prose[next] === ')') return next;
    if (next === end) return undefined;
    const quote = prose[next];
    if (quote !== '"' && quote !== "'") return undefined;
    const titleEnd = (quote === '"' ? doubleEnd : singleEnd)(next + 1);
    const close = nonspace(titleEnd + 1);
    return prose[titleEnd] === quote && prose[close] === ')' ? close : undefined;
  }
  const targets: string[] = [];
  let cursor = 0;
  while (cursor < prose.length) {
    const span = nextBracketSpan(prose, cursor, true);
    if (!span) break;
    cursor = span.end;
    if (prose[cursor] !== '(') continue;
    const start = nonspace(cursor + 1);
    // Angle-bracket destinations support spaces. Preserve the plain alternative when angle syntax is malformed.
    const ends = [];
    if (prose[start] === '<') {
      const end = angleEnd(start + 1);
      if (prose[end] === '>') ends.push(end + 1);
    }
    const plainEnd = destinationEnd(start);
    if (plainEnd > start) ends.push(plainEnd);
    for (const end of ends) {
      const close = closing(end);
      if (close === undefined) continue;
      targets.push(unwrapAngle(prose.slice(start, end)));
      cursor = close + 1;
      break;
    }
  }
  return targets;
}

function headingText(text: string): string | undefined {
  const prefix = /^\s{0,3}#{1,6}\s+/.exec(text);
  if (!prefix) return undefined;
  const body = text.slice(prefix[0].length).trimEnd();
  let end = body.length;
  while (body[end - 1] === '#') end--;
  return body.slice(0, end).trimEnd();
}

function stripMarkdownLinkTargets(text: string): string {
  const parts: string[] = [];
  const closeParen = lookahead(text, (c) => c === ')');
  let offset = 0;
  let cursor = 0;
  while (cursor < text.length) {
    const span = nextBracketSpan(text, cursor);
    if (!span) break;
    cursor = span.end;
    if (text[cursor] !== '(') continue;
    const end = closeParen(cursor + 1);
    if (text[end] !== ')') break;
    parts.push(text.slice(offset, span.start), span.inside);
    offset = end + 1;
    cursor = offset;
  }
  parts.push(text.slice(offset));
  return parts.join('');
}

export function extractMarkdownLinks(markdown: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  for (const { text, line } of proseLines(markdown)) {
    const prose = stripInlineCode(text);
    const definition = REFERENCE_DEFINITION.exec(prose);
    if (definition?.[1] !== undefined) {
      links.push({ target: unwrapAngle(definition[1]), line });
      continue;
    }
    for (const target of markdownTargets(prose)) links.push({ target, line });
  }
  return links;
}

/** GitHub-compatible heading anchor (github-slugger rules, without duplicate numbering). */
export function githubSlug(heading: string): string {
  return stripMarkdownLinkTargets(heading)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

/** All heading anchors of a Markdown document; duplicates get `-1`, `-2`, … like on GitHub. */
export function extractMarkdownHeadingSlugs(markdown: string): Set<string> {
  const slugs = new Set<string>();
  const seen = new Map<string, number>();
  for (const { text } of proseLines(markdown)) {
    const heading = headingText(text);
    if (heading === undefined) continue;
    const slug = githubSlug(heading);
    const count = seen.get(slug) ?? 0;
    seen.set(slug, count + 1);
    slugs.add(count === 0 ? slug : `${slug}-${String(count)}`);
  }
  return slugs;
}

const ENTITIES: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
const decodeEntities = (value: string): string => value.replace(/&(?:amp|lt|gt|quot|#39);/g, (e) => ENTITIES[e] ?? e);
const lineAt = (text: string, index: number): number => text.slice(0, index).split('\n').length;

export function extractHtmlLinks(html: string): ExtractedLink[] {
  const links: ExtractedLink[] = [];
  for (const match of html.matchAll(/\b(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    const value = match[1] ?? match[2] ?? '';
    links.push({ target: decodeEntities(value), line: lineAt(html, match.index) });
  }
  return links;
}

export function extractHtmlIds(html: string): Set<string> {
  const ids = new Set<string>();
  for (const match of html.matchAll(/\bid\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    ids.add(decodeEntities(match[1] ?? match[2] ?? ''));
  }
  return ids;
}
