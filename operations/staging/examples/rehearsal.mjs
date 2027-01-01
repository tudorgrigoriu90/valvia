// Entirely synthetic. This rehearsal never calls Valvia, GitHub or Google.
// Only the miniature HTML and local policy checks actually run. CI receipts
// below simulate upstream checks, never valid for a real deployment.
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { pathToFileURL } from 'node:url';
import { inspectStage } from '../code/inspect-stage.mjs';
import { Desk } from '../code/desk.mjs';
import { fileManifest, targetDigest } from '../code/manifest.mjs';

export const engineer = { id: 'demo-engineer', role: 'engineer' };
export const reviewer = { id: 'demo-reviewer', role: 'reviewer' };
export const owner = { id: 'demo-owner', role: 'owner' };
export const ci = { id: 'demo-ci', role: 'ci' };
export const release = 'demo-copy-correction';

export function sample(index = 1) {
  const id = 'rc' + index;
  const renderer = index === 1 ? 'legacy-frame-map' : 'stable-frame-map';
  const inner = '<main data-renderer="' + renderer + '">About Valvia · Echocardiography</main>';
  const html =
    '<html><head><meta name="robots" content="noindex,nofollow"></head><body>' +
    '<aside data-valvia-stage="' +
    id +
    '">Valvia Staging · ' +
    id +
    '</aside>' +
    inner +
    '</body></html>';
  const pub = '<html><head></head><body>' + inner + '</body></html>';
  const root = mkdtempSync(join(tmpdir(), 'valvia-rehearsal-'));
  let stage, artifact;
  try {
    writeFileSync(join(root, 'index.html'), html);
    const result = inspectStage(root);
    if (!result.ok || result.candidate !== id) throw new Error(JSON.stringify(result));
    stage = fileManifest(root).digest;
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
  const dist = mkdtempSync(join(tmpdir(), 'valvia-public-fixture-'));
  try {
    writeFileSync(join(dist, 'index.html'), pub);
    artifact = fileManifest(dist).digest;
  } finally {
    rmSync(dist, { recursive: true, force: true });
  }
  const targets = [
    { id: 'about.spelling', digest: targetDigest('site', { text: 'Echocardiography' }) },
    { id: 'atlas.frame-selector', digest: targetDigest('atlas', { renderer }) },
    {
      id: 'reference.fac.link',
      digest: targetDigest('guide', { method: 'fac-measurement' }),
      dependsOn: ['atlas.frame-selector'],
    },
  ];
  const build = {
    id,
    revision: index.toString(16).padStart(40, '0'),
    stage,
    artifact,
    impact: index === 1 ? 'copy' : 'behavior',
    verifiedCopy: index === 1,
    paths: index === 1 ? ['site/pages/about.astro'] : ['site/pages/about.astro', 'site/components/Frames.astro'],
    required: targets.map((t) => t.id),
  };
  return { release, build, targets };
}
export function event(d, e, actor) {
  const { candidate, epoch } = d.current();
  return d.command({ ...e, candidate, epoch }, actor);
}
export function approvePending(d) {
  const { candidate, review } = d.current();
  for (const t of review.targets.filter((t) => t.status === 'pending' && !t.issue))
    d.review({ candidate, target: t.id, version: t.version, action: 'approved' }, reviewer);
}
export function simulateChecks(d) {
  for (const name of d.current().missing) {
    const { epoch, candidate } = d.current();
    event(d, { type: 'test', name, result: 'pass', evidence: ['simulation', candidate, epoch, name].join('/') }, ci);
  }
}
export function authorize(d) {
  return event(d, { type: 'authorize', approvalKey: d.current().approvalKey }, owner);
}
export function rehearse() {
  const d = new Desk(),
    rows = [];
  const record = (step) => {
    const v = d.current();
    rows.push({
      step,
      candidate: v.candidate,
      lane: v.lane,
      epoch: v.epoch,
      outstanding: v.missing.length,
      blockers: v.blockers,
      approvals: v.review.targets.filter((t) => t.status === 'approved').map((t) => t.id),
      eligible: v.canRelease,
    });
  };
  try {
    d.register({ ...sample(1), previous: null, version: 0 }, engineer);
    record('Spelling correction submitted');
    approvePending(d);
    simulateChecks(d);
    record('Checks complete, owner decision pending');
    authorize(d);
    record('Owner authorised the first build');
    event(
      d,
      { type: 'finding', level: 'serious', key: 'frames', note: 'A shared viewer can select the wrong frame.' },
      reviewer,
    );
    record('Serious defect found before publication');
    d.register({ ...sample(2), previous: 'rc1', version: d.current().version }, engineer);
    record('Frame selector corrected, dependent link reopened');
    event(d, { type: 'disposition', key: 'frames', note: 'Map by stable frame ID and cover both phases.' }, engineer);
    event(
      d,
      { type: 'resolve', key: 'frames', note: 'Verified both frames from the reference popup and the Atlas.' },
      reviewer,
    );
    approvePending(d);
    record('Resolution confirmed, full regression still required');
    simulateChecks(d);
    record('Full regression simulated, owner decision pending');
    authorize(d);
    record('New authorisation for corrected build only');
    return rows;
  } finally {
    d.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  process.stdout.write(JSON.stringify({ simulation: true, published: false, steps: rehearse() }, null, 2) + '\n');
