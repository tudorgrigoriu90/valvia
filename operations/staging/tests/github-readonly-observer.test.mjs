import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { GitHubReadonlyObserver } from '../code/github-readonly-observer.mjs';

const candidate = {
  repository: 'tudorgrigoriu90/valvia',
  revision: 'a'.repeat(40),
  run: 123,
  attempt: 2,
};
const artifact = { archiveSha256: 'b'.repeat(64), publicationEligible: false };
const bytes = Buffer.from('synthetic workflow bytes');

function mock(overrides = {}) {
  const calls = [];
  const paths = {
    '/branches/main': { commit: { sha: candidate.revision } },
    '/actions/runs/123/attempts/2': { id: 123 },
    '/actions/runs/123/attempts/2/jobs?per_page=100&page=1': { total_count: 1, jobs: [{ id: 2 }] },
    '/actions/runs/123/artifacts?per_page=100&page=1': { total_count: 1, artifacts: [{ id: 3 }] },
    ['/commits/' + candidate.revision + '/check-runs?filter=latest&per_page=100&page=1']: {
      total_count: 1,
      check_runs: [{ id: 4 }],
    },
    ['/contents/.github/workflows/ci.yml?ref=' + candidate.revision]: {
      type: 'file',
      encoding: 'base64',
      content: bytes.toString('base64'),
      size: bytes.length,
    },
    ...overrides,
  };
  const fetchImpl = async (input, config) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://api.github.com');
    assert.ok(url.pathname.startsWith('/repos/tudorgrigoriu90/valvia'));
    assert.equal(config.method, 'GET');
    assert.equal(config.redirect, 'error');
    const path = url.pathname.slice('/repos/tudorgrigoriu90/valvia'.length) + url.search;
    assert.ok(Object.hasOwn(paths, path), 'unexpected route');
    calls.push(path);
    return new Response(JSON.stringify(paths[path]));
  };
  return { calls, fetchImpl };
}
test('reads exact attempt, bounded collections, and actual workflow bytes without write access', async () => {
  const fixture = mock();
  const client = new GitHubReadonlyObserver({ fetchImpl: fixture.fetchImpl });
  const result = await client.observeSource(candidate, artifact);
  assert.equal(result.main, candidate.revision);
  assert.equal(result.workflowDigest, createHash('sha256').update(bytes).digest('hex'));
  assert.equal(result.jobCount, 1);
  assert.equal(result.artifactCount, 1);
  assert.equal(result.checkCount, 1);
  assert.deepEqual(result.publicArtifact, artifact);
  assert.equal(fixture.calls.length, 6);
});
test('refuses incorrect repository and inconsistent workflow bytes', async () => {
  const client = new GitHubReadonlyObserver({ fetchImpl: mock().fetchImpl });
  await assert.rejects(() => client.observeSource({ ...candidate, repository: 'other/repo' }, artifact));
  const path = '/contents/.github/workflows/ci.yml?ref=' + candidate.revision;
  const altered = new GitHubReadonlyObserver({
    fetchImpl: mock({
      [path]: { type: 'file', encoding: 'base64', content: 'YWJj', size: 77 },
    }).fetchImpl,
  });
  await assert.rejects(() => altered.observeSource(candidate, artifact), /completely observed/);
});
test('refuses truncated GitHub collections even when a first record is successful', async () => {
  const client = new GitHubReadonlyObserver({
    fetchImpl: mock({
      '/actions/runs/123/attempts/2/jobs?per_page=100&page=1': { total_count: 2, jobs: [{ id: 2 }] },
      '/actions/runs/123/attempts/2/jobs?per_page=100&page=2': { total_count: 2, jobs: [] },
    }).fetchImpl,
  });
  await assert.rejects(() => client.observeSource(candidate, artifact));
});
