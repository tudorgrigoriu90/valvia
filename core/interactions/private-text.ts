/** Minimal structural tokenizer for private manuscript display. No HTML execution or arbitrary links. */
import { tableRows } from './manuscript';
export interface Inline {
  text: string;
  href?: string;
}
export type TextBlock = { kind: 'heading' | 'paragraph' | 'item'; text: string } | { kind: 'table'; rows: string[][] };
export function inlineText(raw: string): Inline[] {
  const clean = (text: string) => text.replace(/\*\*/g, '').replace(/`/g, '');
  const out: Inline[] = [];
  let offset = 0;
  for (const match of raw.matchAll(/\[([^\]]+)\]\(([^\s)]+)\)/g)) {
    const index = match.index;
    if (index > offset) out.push({ text: clean(raw.slice(offset, index)) });
    const title = clean(match[1] ?? '');
    const url = match[2] ?? '';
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
    offset = index + match[0].length;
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
