import { describe, expect, it } from 'vitest';
import { candidateIssue } from './issue';
import { unreportedIssues } from './reconcile-issues';
import type { Candidate } from './state';

const document: Candidate = {
  origin: 'pubmed',
  title: 'Synthetic document',
  date: '2027-01-01',
  journal: 'Synthetic journal',
  pmid: '99999999',
  doi: '10.9999/synthetic',
};
const candidate = candidateIssue(document, { sources: [], topicsBySource: new Map() });
const bot = { id: 41898282 };
const prior = { number: 10, body: candidate.body, user: bot };

describe('source watcher reviewed-state retry', () => {
  it('creates one issue on the first attempt but none after a failed state PR write', () => {
    expect(unreportedIssues([candidate], [])).toEqual([candidate]);
    expect(unreportedIssues([candidate], [prior])).toEqual([]);
  });
  it('matches stable keys even when the title changes or PMID is missing', () => {
    const revised = candidateIssue(
      { ...document, title: 'Updated synthetic title', pmid: undefined },
      { sources: [], topicsBySource: new Map() },
    );
    expect(unreportedIssues([revised], [prior])).toEqual([]);
  });
  it('rejects duplicate prior bot issues and unmarked candidate reports', () => {
    expect(() => unreportedIssues([candidate], [prior, { ...prior, number: 11 }])).toThrow('Duplicate');
    expect(() => unreportedIssues([{ ...candidate, body: 'No key' }], [])).toThrow('stable key');
  });
  it('does not trust another user copying a marker or a PR body', () => {
    expect(unreportedIssues([candidate], [{ ...prior, user: { id: 42 } }])).toEqual([candidate]);
    expect(unreportedIssues([candidate], [{ ...prior, pull_request: {} }])).toEqual([candidate]);
  });
});
