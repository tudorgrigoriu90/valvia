import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

const workflow = parse(readFileSync(new URL('../../../.github/workflows/ci.yml', import.meta.url), 'utf8'));
const jobs = workflow.jobs;

test('sealed build cannot automatically deploy and every public output requires an isolation pass', () => {
  assert.deepEqual(Object.keys(jobs).sort(), ['insights-fixture', 'staging-verification', 'verify']);
  assert.deepEqual(workflow.permissions, { contents: 'read' });
  for (const [name, job] of Object.entries(jobs)) {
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
  assert.match(upload.if, /steps\.public_isolation_final\.outcome == 'success'/);
  assert.equal(upload.with.path, '${{ runner.temp }}/valvia-sealed/artifact.tar');
  assert.equal(upload.with['if-no-files-found'], 'error');
});

test('manual environment rehearsal matches inert template and cannot publish or obtain credentials', () => {
  const template = parse(
    readFileSync(new URL('../examples/protected-environment-rehearsal.yml', import.meta.url), 'utf8'),
  );
  const installed = parse(
    readFileSync(new URL('../../../.github/workflows/protected-environment-rehearsal.yml', import.meta.url), 'utf8'),
  );
  assert.deepEqual(installed, template);
  assert.deepEqual(Object.keys(template.on), ['workflow_dispatch']);
  assert.deepEqual(template.permissions, {});
  assert.deepEqual(template.concurrency, {
    group: 'valvia-protected-environment-rehearsal',
    'cancel-in-progress': false,
  });
  assert.deepEqual(Object.keys(template.jobs), ['synthetic-owner-gate']);
  const job = template.jobs['synthetic-owner-gate'];
  assert.equal(job.environment, 'valvia-publisher-rehearsal');
  assert.deepEqual(job.permissions, {});
  assert.equal(job.if, "github.ref == 'refs/heads/main' && github.run_attempt == 1");
  assert.equal(job.steps.length, 1);
  assert.deepEqual(Object.keys(job.steps[0]).sort(), ['name', 'run']);
  assert.equal(
    job.steps[0].run,
    "printf '%s\\n' 'Synthetic owner gate passed; no site artifact, credential, or publication.'",
  );
});
