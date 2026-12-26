export interface BracketSpan {
  start: number;
  end: number;
  inside: string;
}

/** Find the next closing bracket without retrying every embedded opening bracket. */
export function nextBracketSpan(text: string, cursor: number, escaped = false): BracketSpan | undefined {
  const start = text.indexOf('[', cursor);
  if (start < 0) return undefined;
  let end = start + 1;
  while (end < text.length && text[end] !== ']') {
    end += escaped && text[end] === '\\' ? 2 : 1;
  }
  if (end >= text.length) return undefined;
  return { start, end: end + 1, inside: text.slice(start + 1, end) };
}

/** Non-overlapping bracket spans, with optional Markdown backslash escaping. */
export function* bracketSpans(text: string, escaped = false): Generator<BracketSpan> {
  let cursor = 0;
  while (cursor < text.length) {
    const span = nextBracketSpan(text, cursor, escaped);
    if (!span) return;
    yield span;
    cursor = span.end;
  }
}
