// Real compiled local site and exact FAC mapping; ALL identities and CI receipts
// below are synthetic. The second renderer fingerprint is an intentional
// synthetic perturbation, not a finding of a real clinical or software defect.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { requireFixture, compareCanonical, regularFile } from '../code/local-paths.mjs';
import { Desk } from '../code/desk.mjs';
import { fileManifest } from '../code/manifest.mjs';
import { wrapStage } from '../code/build-local.mjs';
import { realTargets } from '../code/real-targets.mjs';
import { DryPublisher } from '../code/dry-publisher.mjs';
import { engineer, reviewer, owner, event, approvePending, simulateChecks, authorize } from './rehearsal.mjs';

const root = requireFixture();
const record = JSON.parse(readFileSync(regularFile(root, 'stage-record.json'), 'utf8'));
assert.equal(record.simulation, true);
assert.equal(record.published, false);
const fixture = join(root, 'build-source'),
  clean = join(fixture, 'dist'),
  stage1 = join(root, 'staging-only');
assert.equal(fileManifest(stage1).digest, record.manifest.digest);
const working = mkdtempSync(join(root, 'simulation-'));
const stage2 = join(working, 'rc2');
const second = wrapStage(clean, stage2, 'dry-rc2');
const baselineDir = join(working, 'known-good'),
  f1 = join(working, 'public-analogue-rc1'),
  f2 = join(working, 'public-analogue-rc2');
function analogue(dir, id) {
  mkdirSync(dir);
  writeFileSync(
    join(dir, 'NOT_FOR_PUBLICATION.json'),
    JSON.stringify({ simulation: true, id, source: record.baseline, cleanBuild: record.cleanBuild }),
  );
  return fileManifest(dir).digest;
}
const old = analogue(baselineDir, 'known-good'),
  a1 = analogue(f1, 'dry-rc1'),
  a2 = analogue(f2, 'dry-rc2');
const p = new DryPublisher(working);
p.add('known-good', baselineDir, old);
p.add('dry-rc1', f1, a1);
p.add('dry-rc2', f2, a2);
p.seed('known-good');
const initial = realTargets(stage1, fixture);
const replacement = realTargets(stage2, fixture, { fixtureRenderer: 'rehearsal-b' });
assert.equal(initial[0].digest, replacement[0].digest);
assert.notEqual(initial[1].digest, replacement[1].digest);
assert.equal(initial[2].digest, replacement[2].digest, 'Only dependency should change');
const d = new Desk(join(working, 'private-synthetic.sqlite')),
  rows = [];
function insert(id, stage, artifact, targets, previous, impact) {
  const b = {
    id,
    stage,
    artifact,
    revision: record.baseline,
    sourceTree: record.sourceTree,
    fixtureOnly: true,
    impact,
    paths: impact === 'copy' ? ['site/pages/about.astro'] : ['site/pages/about.astro', 'site/scripts/method-figure.ts'],
    verifiedCopy: impact === 'copy',
    required: targets.map((t) => t.id),
  };
  d.register(
    {
      release: 'compiled-local-rehearsal',
      build: b,
      targets,
      previous,
      version: previous === null ? 0 : d.current().version,
    },
    engineer,
  );
}
function row(step) {
  const v = d.current();
  rows.push({
    step,
    lane: v.lane,
    candidate: v.candidate,
    epoch: v.epoch,
    blockers: v.blockers,
    remaining: v.missing,
    approved: v.review.targets.filter((t) => t.status === 'approved').map((t) => t.id),
    canRelease: v.canRelease,
    simulatedActive: p.active().id,
  });
}
try {
  insert('dry-rc1', record.manifest.digest, a1, initial, null, 'copy');
  approvePending(d);
  simulateChecks(d);
  authorize(d);
  assert.equal(d.current().lane, 'copy');
  const staleClaim = p.queue(d);
  row('Exact RC1 approved and queued with synthetic proof');
  event(
    d,
    {
      type: 'finding',
      level: 'serious',
      key: 'synthetic-viewer-defect',
      note: 'Fictional shared viewer defect discovered before dispatch.',
    },
    reviewer,
  );
  assert.equal(d.current().lane, 'full');
  assert.equal(d.current().canRelease, false);
  assert.throws(() => p.dispatch(d, staleClaim), /blocked before dispatch/);
  assert.equal(p.active().id, 'known-good');
  row('Serious finding blocks queued RC1; previous fixture untouched');

  insert('dry-rc2', second.stage.digest, a2, replacement, 'dry-rc1', 'behavior');
  const pending = d
    .current()
    .review.targets.filter((t) => t.status === 'pending')
    .map((t) => t.id)
    .sort(compareCanonical);
  assert.deepEqual(pending, ['atlas.frame-selector', 'reference.fac.link']);
  assert.equal(d.current().review.targets.find((t) => t.id === 'about.spelling').status, 'approved');
  row('Replacement invalidates FAC and shared renderer only');
  event(
    d,
    { type: 'disposition', key: 'synthetic-viewer-defect', note: 'Synthetic renderer fingerprint replaced.' },
    engineer,
  );
  event(
    d,
    { type: 'resolve', key: 'synthetic-viewer-defect', note: 'Synthetic resolution only; no real defect asserted.' },
    reviewer,
  );
  approvePending(d);
  simulateChecks(d);
  assert.equal(d.current().canRelease, false);
  assert.throws(() => p.queue(d), /No exact owner clearance/);
  row('Full synthetic checks pass; still blocked without fresh approval');
  authorize(d);
  assert.equal(p.dispatch(d, p.queue(d)).id, 'dry-rc2');
  row('Fresh exact approval switches local fixture only');
  assert.throws(
    () =>
      p.rollback(d, {
        id: 'known-good',
        expectedCurrent: 'dry-rc2',
        exactDigest: old,
        actor: reviewer,
        simulation: true,
      }),
    /owner/,
  );
  p.rollback(d, { id: 'known-good', expectedCurrent: 'dry-rc2', exactDigest: old, actor: owner, simulation: true });
  assert.equal(p.active().id, 'known-good');
  assert.equal(d.current().canRelease, false);
  row('Separately owner-authorised simulated rollback restores exact fixture');
} finally {
  d.close();
}
const result = {
  simulation: true,
  published: false,
  ciEvidence: 'synthetic only',
  clinicalReview: 'none',
  actualTargets: initial,
  stageCandidates: [record.manifest.digest, second.stage.digest],
  steps: rows,
};
writeFileSync(join(working, 'rehearsal-result.json'), JSON.stringify(result, null, 2));
process.stdout.write(JSON.stringify(result, null, 2) + '\n');
