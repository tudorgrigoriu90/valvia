import { describe, it, expect } from 'vitest';
import { inlineText, textBlocks } from './private-text';
describe('private clinical manuscript rendering', () => {
  it('renders only permitted HTTPS links, never private drive IDs or script URLs', () => {
    expect(
      inlineText(
        '**Source** [primary](https://example.com/p) [private](https://drive.google.com/x) [bad](javascript:alert) [internal](#local)',
      ),
    ).toEqual([
      { text: 'Source ' },
      { text: 'primary', href: 'https://example.com/p' },
      { text: ' ' },
      { text: 'private' },
      { text: ' ' },
      { text: 'bad' },
      { text: ' ' },
      { text: 'internal' },
    ]);
  });
  it('renders paragraphs headings tables and list items, omitting executable and private provenance text', () => {
    const text =
      '## Heading\nParagraph\n\n- list\n1. sequence\n| A | B |\n|---|---|\n| x | y |\n```mermaid\nflowchart TD\n```\n**Internal provenance only.** private\n';
    expect(textBlocks(text)).toEqual([
      { kind: 'heading', text: 'Heading' },
      { kind: 'paragraph', text: 'Paragraph' },
      { kind: 'item', text: 'list' },
      { kind: 'item', text: 'sequence' },
      {
        kind: 'table',
        rows: [
          ['A', 'B'],
          ['x', 'y'],
        ],
      },
    ]);
    expect(
      textBlocks(
        '### Card\n**Title**\n**Model limits** — held\n- **AS → MR** — direction\n[All pairs](#index)\n| h | x |\n|---|---|\n| a | b |',
        true,
      ),
    ).toEqual([{ kind: 'paragraph', text: '**Model limits** — held' }]);
  });
});
