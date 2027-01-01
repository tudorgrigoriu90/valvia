// Fixed-repository observations for an independently operated release verifier.
// This client makes GET requests only. It never signs receipts, grants access,
// changes repository state, dispatches workflows, or publishes Pages.
import { createHash } from 'node:crypto';

const repository = 'tudorgrigoriu90/valvia';
const base = 'https://api.github.com/repos/' + repository;
const maximum = 8 * 1024 * 1024;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const revision = (x) => typeof x === 'string' && /^[a-f0-9]{40}$/.test(x);
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function limitedJson(response) {
  need(response.ok, 'read-only GitHub observation failed: ' + response.status);
  const declared = response.headers.get('content-length');
  need(declared === null || Number(declared) <= maximum, 'GitHub response exceeds bound');
  const reader = response.body?.getReader();
  need(reader, 'GitHub response missing body');
  const blocks = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      need(size <= maximum, 'GitHub response exceeds bound');
      blocks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel();
  }
  return JSON.parse(Buffer.concat(blocks).toString('utf8'));
}

export class GitHubReadonlyObserver {
  #fetch;
  #headers;
  constructor({ token, fetchImpl = globalThis.fetch } = {}) {
    need(typeof fetchImpl === 'function', 'read-only HTTP client missing');
    need(
      token === undefined || (typeof token === 'string' && token.length > 0 && !/[\r\n]/.test(token)),
      'invalid credential',
    );
    this.#fetch = fetchImpl;
    this.#headers = {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'Valvia-independent-release-observer',
      'Cache-Control': 'no-cache',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    };
  }
  async #get(path = '') {
    const response = await this.#fetch(base + path, {
      method: 'GET',
      redirect: 'error',
      headers: this.#headers,
      signal: AbortSignal.timeout(15000),
    });
    return limitedJson(response);
  }
  async #pages(path, key) {
    const all = [];
    let total;
    for (let page = 1; page <= 10; page++) {
      const separator = path.includes('?') ? '&' : '?';
      const data = await this.#get(path + separator + 'per_page=100&page=' + page);
      const list = key ? data[key] : data;
      need(Array.isArray(list) && list.length <= 100, 'invalid GitHub page');
      if (key) {
        need(
          Number.isSafeInteger(data.total_count) && data.total_count >= 0 && data.total_count <= 1000,
          'invalid GitHub count',
        );
        total ??= data.total_count;
        need(total === data.total_count, 'GitHub count changed while reading');
      }
      all.push(...list);
      if (key ? all.length >= total : list.length < 100) {
        if (key) need(all.length === total, 'incomplete GitHub collection');
        return all;
      }
    }
    throw new Error('GitHub collection exceeds safe pagination bound');
  }
  async #workflowDigest(ref, filename) {
    need(revision(ref) && ['ci.yml', 'publish-frozen.yml'].includes(filename), 'unexpected workflow path');
    const page = await this.#get('/contents/.github/workflows/' + filename + '?ref=' + ref);
    need(
      page?.type === 'file' && page.encoding === 'base64' && typeof page.content === 'string',
      'workflow bytes missing',
    );
    const bytes = Buffer.from(page.content.replace(/\s/g, ''), 'base64');
    need(bytes.length > 0 && bytes.length === page.size, 'workflow not completely observed');
    return sha256(bytes);
  }
  #runPath(run, attempt) {
    need(positive(run) && positive(attempt), 'invalid workflow run');
    return '/actions/runs/' + run + '/attempts/' + attempt;
  }
  async observeSource(candidate, publicArtifact) {
    need(candidate.repository === repository && revision(candidate.revision), 'wrong candidate repository or revision');
    const path = this.#runPath(candidate.run, candidate.attempt);
    const [branch, run, jobs, artifacts, checkRuns, workflowDigest] = await Promise.all([
      this.#get('/branches/main'),
      this.#get(path),
      this.#pages(path + '/jobs', 'jobs'),
      this.#pages('/actions/runs/' + candidate.run + '/artifacts', 'artifacts'),
      this.#pages('/commits/' + candidate.revision + '/check-runs?filter=latest', 'check_runs'),
      this.#workflowDigest(candidate.revision, 'ci.yml'),
    ]);
    // publicArtifact comes from an independently checked local ZIP, not the
    // workflow's claimed text or a new build. The separate evidence verifier
    // checks it against the observed run, checksum and candidate.
    return {
      main: branch.commit?.sha,
      run,
      jobs,
      jobCount: jobs.length,
      artifacts,
      artifactCount: artifacts.length,
      checkRuns,
      checkCount: checkRuns.length,
      workflowDigest,
      archiveSha256: publicArtifact?.archiveSha256,
      publicArtifact,
    };
  }
  async observeProtection(candidate, policy) {
    need(candidate.repository === repository && revision(candidate.revision), 'wrong candidate repository or revision');
    need(policy?.protectionMode === 'ruleset' || policy?.protectionMode === 'classic', 'protection mode missing');
    if (policy.protectionMode === 'ruleset') need(positive(policy.rulesetId), 'ruleset identity missing');
    const detail =
      policy.protectionMode === 'ruleset'
        ? Promise.all([this.#get('/rulesets/' + policy.rulesetId), this.#pages('/rules/branches/main')])
        : this.#get('/branches/main/protection').then((p) => [p, []]);
    const [repo, pages, branch, pagesEnvironment, branchPolicies, details, workflowDigest, publisherWorkflowDigest] =
      await Promise.all([
        this.#get(),
        this.#get('/pages'),
        this.#get('/branches/main'),
        this.#get('/environments/github-pages'),
        this.#pages('/environments/github-pages/deployment-branch-policies', 'branch_policies'),
        detail,
        this.#workflowDigest(candidate.revision, 'ci.yml'),
        this.#workflowDigest(candidate.revision, 'publish-frozen.yml'),
      ]);
    // Only the independently reviewed denial rehearsal can supply
    // denialRehearsed. A read of settings cannot invent that evidence.
    return {
      repository: repo,
      pages,
      branch,
      pagesEnvironment,
      branchPolicies,
      workflowDigest,
      publisherWorkflowDigest,
      ...(policy.protectionMode === 'ruleset'
        ? { ruleset: details[0], effectiveBranchRules: details[1], effectiveRuleCount: details[1].length }
        : { branchProtection: details[0] }),
    };
  }
  async observeTransport(candidate, publisherRun, publisherAttempt, byteProof) {
    need(candidate.repository === repository && revision(candidate.revision), 'wrong candidate repository or revision');
    const path = this.#runPath(publisherRun, publisherAttempt);
    const [branch, run, jobs, artifacts, publisherWorkflowDigest, approvals] = await Promise.all([
      this.#get('/branches/main'),
      this.#get(path),
      this.#pages(path + '/jobs', 'jobs'),
      this.#pages('/actions/runs/' + publisherRun + '/artifacts', 'artifacts'),
      this.#workflowDigest(candidate.revision, 'publish-frozen.yml'),
      this.#get('/actions/runs/' + publisherRun + '/approvals'),
    ]);
    return {
      main: branch.commit?.sha,
      run,
      jobs,
      jobCount: jobs.length,
      artifacts,
      artifactCount: artifacts.length,
      publisherWorkflowDigest,
      approvals,
      byteProof,
    };
  }
}
