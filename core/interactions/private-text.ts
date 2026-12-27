import { nextBracketSpan } from '../bracket-spans';
/** Minimal structural tokenizer for private manuscript display. No HTML execution or arbitrary links. */
import { tableRows } from './manuscript';
export interface Inline {
  text: string;
  href?: string;
}
export type TextBlock = { kind: 'heading' | 'paragraph' | 'item'; text: string } | { kind: 'table'; rows: string[][] };
export function inlineText(raw: string): Inline[] {
  const clean = (text: string) => text.replaceAll('**', '').replaceAll('`', '');
  const out: Inline[] = [];
  let offset = 0;
  let stop = 0;
  let cursor = 0;
  while (cursor < raw.length) {
    const span = nextBracketSpan(raw, cursor);
    if (!span) break;
    cursor = span.end;
    if (!span.inside || raw[span.end] !== '(') continue;
    const urlStart = span.end + 1;
    // The next delimiter can be reused across invalid, nested candidates.
    if (stop < urlStart) {
      stop = urlStart;
      while (stop < raw.length && !/[\s)]/.test(raw[stop] ?? '')) stop++;
    }
    if (stop === urlStart || raw[stop] !== ')') continue;
    const index = span.start;
    if (index > offset) out.push({ text: clean(raw.slice(offset, index)) });
    const title = clean(span.inside);
    const url = raw.slice(urlStart, stop);
    try {
      const parsed = new URL(url);
      if (
        parsed.protocol === 'https:' &&
        !parsed.username &&
        !parsed.password &&
        !['drive.google.com', 'docs.google.com', 'chatgpt.com'].includes(parsed.hostname)
      )
        out.push({ text: title, href: parsed.href });
      else out.push({ text: title });
    } catch {
      out.push({ text: title });
    }
    offset = stop + 1;
    cursor = offset;
  }
  if (offset < raw.length) out.push({ text: clean(raw.slice(offset)) });
  return out;
}
export function textBlocks(body: string, cardOnly = false): TextBlock[] {
  const lines = body.split(/\r?\n/);
  const blocks: TextBlock[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]?.trim() ?? '';
    if (line.startsWith('```')) {
      fence = !fence;
      continue;
    }
    if (fence || !line) continue;
    if (line.startsWith('**Internal provenance only.**')) continue;
    if (
      cardOnly &&
      (line.startsWith('### ') ||
        /^\*\*[^*]+\*\*$/.test(line) ||
        /^- \*\*[A-Z]{2} → [A-Z]{2}/.test(line) ||
        line.startsWith('[All pairs]'))
    )
      continue;
    if (line.startsWith('|') && line.endsWith('|')) {
      const table = [line];
      while ((lines[i + 1]?.trim() ?? '').startsWith('|')) {
        i++;
        table.push(lines[i]?.trim() ?? '');
      }
      if (!cardOnly) blocks.push({ kind: 'table', rows: tableRows(table.join('\n')) });
      continue;
    }
    if (line.startsWith('#')) blocks.push({ kind: 'heading', text: line.replace(/^#+\s*/, '') });
    else if (/^(?:- |\d+\. )/.test(line)) blocks.push({ kind: 'item', text: line.replace(/^(?:- |\d+\. )/, '') });
    else blocks.push({ kind: 'paragraph', text: line });
  }
  return blocks;
}
