/** Layout metadata is presentation-only: never store clinical content or infer sentence boundaries. */
import { createHash } from 'node:crypto';
import type { ContentBundle } from '../../core/content/types';
import { NOTE_LAYOUTS } from './structured-note-layouts';

interface Boundary {
  /** Exclusive end offset in JS UTF-16 code units; starts at the preceding end, or zero. */
  end: number;
  /** Optional exclusive emphasis end. Emphasis starts at the beginning of the item. */
  emphasisEnd?: number;
}

export type LayoutKind = 'list' | 'paragraphs' | 'qualification';
export interface NoteLayout {
  /** Digest of the unnormalised canonical note, encoded in UTF-8. */
  sha256: string;
  groups: { kind: LayoutKind; pieces: Boundary[] }[];
}

interface NotePiece {
  text: string;
  emphasis: string;
  remainder: string;
}

export interface NoteGroup {
  kind: LayoutKind;
  pieces: NotePiece[];
}

const digest = (text: string): string => createHash('sha256').update(text, 'utf8').digest('hex');

/** Fail closed: source edits, invalid or ambiguous layout metadata never change the displayed prose. */
export function resolveNoteLayout(text: string, layout: NoteLayout | undefined): NoteGroup[] | undefined {
  if (layout?.sha256 !== digest(text) || layout.groups.length === 0) return undefined;
  let start = 0;
  const groups: NoteGroup[] = [];
  for (const group of layout.groups) {
    if (!['list', 'paragraphs', 'qualification'].includes(group.kind) || group.pieces.length === 0) return undefined;
    const pieces: NotePiece[] = [];
    for (const { end, emphasisEnd } of group.pieces) {
      // A boundary between words preserves spacing and cannot split a Unicode code point or operator.
      if (
        !Number.isInteger(end) ||
        end <= start ||
        end > text.length ||
        (end < text.length && !/\s/.test(text.charAt(end - 1)))
      )
        return undefined;
      if (
        emphasisEnd !== undefined &&
        (!Number.isInteger(emphasisEnd) ||
          emphasisEnd <= start ||
          emphasisEnd >= end ||
          !/\s/.test(text.charAt(emphasisEnd)))
      )
        return undefined;
      const item = text.slice(start, end);
      if (item.trim() === '') return undefined;
      const emphasis = emphasisEnd === undefined ? '' : text.slice(start, emphasisEnd);
      pieces.push({ text: item, emphasis, remainder: text.slice(emphasisEnd ?? start, end) });
      start = end;
    }
    groups.push({ kind: group.kind, pieces });
  }
  return start === text.length ? groups : undefined;
}

export function structuredNote(topicId: string, blockId: string, text: string): NoteGroup[] | undefined {
  return resolveNoteLayout(text, NOTE_LAYOUTS[`${topicId}#${blockId}`]);
}

/** CI fails on stale layout metadata, including a removed/renamed topic or block. */
export function noteLayoutProblems(
  bundle: ContentBundle,
  layouts: Readonly<Record<string, NoteLayout>> = NOTE_LAYOUTS,
): string[] {
  return Object.entries(layouts).flatMap(([key, layout]) => {
    const [topicId, blockId] = key.split('#');
    const block = bundle.topics.get(topicId ?? '')?.blocks?.find(({ id }) => id === blockId);
    return block?.type === 'note' && resolveNoteLayout(block.text, layout) !== undefined
      ? []
      : [`Structured note layout mismatch: ${key}. Review offsets and source digest; intact prose is the fallback.`];
  });
}
