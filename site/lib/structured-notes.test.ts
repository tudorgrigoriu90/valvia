import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadContent } from '../../core/content/loader';
import { NOTE_LAYOUTS } from './structured-note-layouts';
import { noteLayoutProblems, resolveNoteLayout, structuredNote, type NoteLayout } from './structured-notes';

const { bundle } = loadContent(process.cwd());

describe('presentation layouts for approved notes', () => {
  it('resolves all authored layouts against the canonical source and preserves every code point', () => {
    expect(noteLayoutProblems(bundle)).toEqual([]);
    expect(Object.keys(NOTE_LAYOUTS)).toHaveLength(11);
    for (const key of Object.keys(NOTE_LAYOUTS)) {
      const [topicId = '', blockId = ''] = key.split('#');
      const block = bundle.topics.get(topicId)?.blocks?.find(({ id }) => id === blockId);
      expect(block?.type).toBe('note');
      if (block?.type !== 'note') throw new Error(key);
      const groups = structuredNote(topicId, blockId, block.text);
      expect(groups, key).toBeDefined();
      const pieces = groups?.flatMap((group) => group.pieces) ?? [];
      expect(pieces.map((piece) => piece.text).join(''), key).toBe(block.text);
      expect(pieces.map((piece) => piece.emphasis + piece.remainder).join(''), key).toBe(block.text);
    }
  });

  it('uses the exact topic and block identity, never a similarly named section', () => {
    const original = bundle.topics
      .get('endocarditis-surgical-thresholds')
      ?.blocks?.find(({ id }) => id === 'other-indications');
    if (original?.type !== 'note') throw new Error('Missing fixture');
    expect(structuredNote('aortic-regurgitation-intervention-thresholds', original.id, original.text)).toBeUndefined();
    expect(
      structuredNote('endocarditis-surgical-thresholds', original.id, original.text + ' Changed.'),
    ).toBeUndefined();
  });

  it('keeps clinically dependent clauses in the same item, and timing qualifications visible', () => {
    const check = (topic: string, id: string) => {
      const block = bundle.topics.get(topic)?.blocks?.find((b) => b.id === id);
      if (block?.type !== 'note') throw new Error(topic);
      return structuredNote(topic, id, block.text);
    };
    const ie = check('endocarditis-surgical-thresholds', 'other-indications');
    expect(ie?.[0]?.pieces[1]?.text).toContain('locally uncontrolled infection');
    expect(ie?.[1]?.kind).toBe('qualification');
    expect(ie?.[1]?.pieces[0]?.text).toContain('after a neurological event');
    const ctrcd = check('ctrcd-definitions', 'esc-ctrcd-asymptomatic');
    expect(ctrcd?.[0]?.pieces[1]?.text).toContain('or a new cardiac biomarker rise (or both).');
    expect(ctrcd?.[1]?.pieces[0]?.text).toContain('do not round into a grade');
    const mitral = check('bioprosthetic-valve-dysfunction', 'serial-mitral');
    expect(mitral?.[0]?.pieces[0]?.text).toContain('OR EOA');
    expect(mitral?.[1]?.pieces[0]?.text).toContain(
      'do not make usual gradient increments an additional mandatory condition',
    );
  });

  it('fails closed on stale hashes and malformed offsets including incomplete coverage', () => {
    const text = 'A: ≥1 cm². B: e′.';
    const sha256 = createHash('sha256').update(text, 'utf8').digest('hex');
    const valid: NoteLayout = {
      sha256,
      groups: [{ kind: 'list', pieces: [{ end: 11, emphasisEnd: 2 }, { end: text.length }] }],
    };
    expect(resolveNoteLayout(text, valid)?.[0]?.pieces[0]?.text).toBe('A: ≥1 cm². ');
    const bad: NoteLayout[] = [
      { ...valid, sha256: 'changed' },
      { ...valid, groups: [] },
      { ...valid, groups: [{ kind: 'list', pieces: [] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: 0 }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: 2.5 }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: 4 }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: text.length + 1 }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: text.length, emphasisEnd: 1 }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: text.length, emphasisEnd: text.length }] }] },
      { ...valid, groups: [{ kind: 'list', pieces: [{ end: 11 }] }] },
    ];
    for (const layout of bad) expect(resolveNoteLayout(text, layout)).toBeUndefined();
  });

  it('identifies stale layout metadata by topic and block in CI', () => {
    const layout = NOTE_LAYOUTS['endocarditis-surgical-thresholds#other-indications'];
    if (layout === undefined) throw new Error('Missing fixture');
    expect(noteLayoutProblems(bundle, { 'not-a-topic#not-a-block': layout })).toEqual([
      expect.stringContaining('not-a-topic#not-a-block'),
    ]);
    expect(
      noteLayoutProblems(bundle, {
        'endocarditis-surgical-thresholds#other-indications': { ...layout, sha256: 'stale' },
      }),
    ).toEqual([expect.stringContaining('endocarditis-surgical-thresholds#other-indications')]);
  });
});
