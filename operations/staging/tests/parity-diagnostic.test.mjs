import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileManifest } from '../code/manifest.mjs';
import { compareProjections } from '../code/parity-diagnostic.mjs';
test('projection diagnostic removes only defined staging annotations and reporting widgets, retains actual changed facts', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'valvia-parity-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const prod = join(root, 'prod'),
    stage = join(root, 'stage');
  mkdirSync(prod);
  mkdirSync(stage);
  const a =
    '<main><figure><p>Fictional 6</p></figure><div class="report-link" data-report-context="{}" data-pagefind-ignore><a data-report-issue>Report</a></div></main>';
  const b =
    '<main><figure data-stage-frame-id="fixture"><p>Fictional 6</p></figure><p class="report-link" data-pagefind-ignore>Public reporting disabled in staging.</p></main>';
  writeFileSync(join(prod, 'index.html'), a);
  writeFileSync(join(stage, 'index.html'), b);
  const compare = () =>
    compareProjections({
      productionRoot: prod,
      stagingRoot: stage,
      expectedProduction: fileManifest(prod).digest,
      expectedStaging: fileManifest(stage).digest,
    });
  const result = compare();
  assert.equal(result.mainDocuments, 1);
  assert.deepEqual(result.unclassifiedMain, []);
  assert.equal(result.independentParityVerified, false);
  assert.equal(result.publicationEligible, false);
  writeFileSync(join(stage, 'index.html'), b.replace('Fictional 6', 'Fictional 7'));
  assert.deepEqual(compare().unclassifiedMain, ['index.html']);
  writeFileSync(join(stage, 'index.html'), b.replace('Public reporting disabled in staging.', 'Unexpected text'));
  assert.throws(compare, /widget/);
});
