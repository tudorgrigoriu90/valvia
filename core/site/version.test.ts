import { describe, expect, it } from 'vitest';
import { contentVersion, reviewStatus, hasUnreviewedContent } from './version';
import { loadContent } from '../content/loader';

describe('contentVersion (TS-04.5.2)', () => {
  it('prefers an explicit version, then the CI commit, else dev', () => {
    expect(contentVersion({ VALVIA_VERSION: '1.2.0', GITHUB_SHA: 'abcdef1234567' })).toBe('1.2.0');
    expect(contentVersion({ GITHUB_SHA: 'abcdef1234567' })).toBe('abcdef1');
    expect(contentVersion({})).toBe('dev');
  });
});

describe('reviewStatus', () => {
  it('labels draft topics as not yet clinically reviewed (PO-3)', () => {
    expect(reviewStatus({ status: 'draft' })).toEqual({ reviewed: false, label: 'Draft: not yet clinically reviewed' });
    expect(reviewStatus({ status: 'in-review' })).toEqual({ reviewed: false, label: 'In clinical review' });
  });

  it('shows the last review date of published topics', () => {
    expect(reviewStatus({ status: 'published', lastReviewed: '2026-11-10' })).toEqual({
      reviewed: true,
      label: 'Last reviewed: 2026-11-10',
    });
    expect(reviewStatus({ status: 'published' })).toEqual({ reviewed: true, label: 'Reviewed' });
  });
});

describe('hasUnreviewedContent', () => {
  const bundle = loadContent(process.cwd()).bundle;
  it('recognises the reviewed release while ignoring empty taxonomy nodes', () => {
    expect(hasUnreviewedContent(bundle)).toBe(false);
    const populated = [...bundle.topics.values()].filter((topic) => (topic.blocks?.length ?? 0) > 0);
    expect(populated).toHaveLength(162);
    expect(populated.every((topic) => topic.status === 'published')).toBe(true);
    expect(populated.filter((topic) => topic.lastReviewed === '2026-12-27')).toHaveLength(57);
    expect([...bundle.sources.values()].filter((source) => source.reviewStatus === 'reviewed')).toHaveLength(51);
    expect(
      [...bundle.topics.values()]
        .filter((topic) => (topic.blocks?.length ?? 0) === 0)
        .every((topic) => topic.status === 'draft'),
    ).toBe(true);
  });
  it('detects an amended populated topic if it is reset to draft', () => {
    const topics = new Map(bundle.topics);
    const topic = topics.get('hfpef-diagnosis');
    if (!topic) throw new Error('Missing fixture');
    const draft = { ...topic };
    delete draft.lastReviewed;
    topics.set(topic.id, { ...draft, status: 'draft' });
    expect(hasUnreviewedContent({ topics, prosthetics: bundle.prosthetics })).toBe(true);
  });
  it('detects new draft prosthetic observations independently of topic-level sign-off', () => {
    const prosthetics = new Map(bundle.prosthetics);
    const valve = prosthetics.get('aortic-edwards-magna-ease-3300tfx');
    if (!valve) throw new Error('Missing fixture');
    const sizes = valve.sizes.map((size) => ({
      ...size,
      values: size.values.map((value) =>
        value.studyObservation === undefined
          ? value
          : { ...value, studyObservation: { ...value.studyObservation, reviewStatus: 'draft' as const } },
      ),
    }));
    prosthetics.set(valve.id, { ...valve, sizes });
    expect(hasUnreviewedContent({ topics: bundle.topics, prosthetics })).toBe(true);
  });
});
