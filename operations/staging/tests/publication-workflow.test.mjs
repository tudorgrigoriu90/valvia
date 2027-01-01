import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const workflow = parse(readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8'));
const jobs = workflow.jobs;

test('public outputs require isolation and only current-main CI can request owner-approved publication', () => {
  assert.deepEqual(Object.keys(jobs).sort(), ['deploy', 'insights-fixture', 'staging-verification', 'verify']);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  for (const [name, job] of Object.entries(jobs)) {
    if (name === 'deploy') continue;
    assert.equal(job.environment, undefined);
    assert.equal(job.permissions?.pages, undefined);
    assert.equal(job.permissions?.['id-token'], undefined);
    assert.ok(job.steps.every((step) => !String(step.uses ?? '').includes('deploy-pages')));
    if (name === 'staging-verification') {
      assert.equal(job.if, undefined);
      assert.equal(job.steps[1].name, 'Verify the exact CI revision');
      continue;
    }
    const first = name === 'verify' ? 'public_isolation' : 'fixture_isolation';
    const final = first + '_final';
    const firstIndex = job.steps.findIndex((step) => step.id === first);
    const finalIndex = job.steps.findIndex((step) => step.id === final);
    const browserIndex = job.steps.findIndex((step) => /Install Playwright browser/.test(step.name));
    assert.ok(firstIndex > 0 && browserIndex > firstIndex && finalIndex > browserIndex);
    assert.match(job.steps[finalIndex].if, new RegExp(`steps\\.${first}\\.outcome == 'success'`));
    for (const step of job.steps.filter((step) => String(step.uses ?? '').includes('upload-artifact'))) {
      assert.match(step.if, new RegExp(`steps\\.${final}\\.outcome == 'success'`));
    }
  }
  const seal = jobs.verify.steps.find((step) => step.name === 'Seal exact public tar');
  const upload = jobs.verify.steps.find((step) => step.name === 'Upload site for GitHub Pages');
  assert.match(seal.if, /steps\.public_isolation_final\.outcome == 'success'/);
  assert.doesNotMatch(seal.if, /github\.event_name/);
  assert.match(upload.if, /github\.event_name == 'push'/);
  assert.match(upload.if, /github\.ref == 'refs\/heads\/main'/);
  assert.match(upload.if, /github\.event_name == 'workflow_dispatch'/);
  assert.match(upload.if, /github\.run_attempt == 1/);
  assert.match(upload.if, /steps\.public_isolation_final\.outcome == 'success'/);
  assert.equal(upload.with.path, '${{ runner.temp }}/valvia-sealed/artifact.tar');
  assert.equal(upload.with['if-no-files-found'], 'error');
});

test('one native owner gate protects the exact same-run tested artifact, without independent release infrastructure', () => {
  const deploy = jobs.deploy;
  assert.deepEqual(deploy.needs, ['verify', 'insights-fixture', 'staging-verification']);
  assert.equal(
    deploy.if,
    "${{ (github.event_name == 'push' || github.event_name == 'workflow_dispatch') && github.ref == 'refs/heads/main' && github.run_attempt == 1 }}",
  );
  assert.deepEqual(deploy.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' });
  assert.equal(deploy.environment.name, 'github-pages');
  assert.deepEqual(deploy.concurrency, { group: 'pages-deploy', 'cancel-in-progress': false });
  assert.equal(deploy.steps.length, 2);
  assert.match(deploy.steps[0].run, /branches\/main/);
  assert.match(deploy.steps[0].run, /test "\$current" = "\$GITHUB_SHA true"/);
  assert.equal(deploy.steps[1].uses, 'actions/deploy-pages@v5');
  assert.equal(deploy.steps[1].with, undefined);
  assert.ok(!JSON.stringify(workflow).includes('valvia-publisher-rehearsal'));
});
