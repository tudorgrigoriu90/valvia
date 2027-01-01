import test from 'node:test';
import assert from 'node:assert/strict';
import { begin, transition, assess, digest } from '../code/release.mjs';
const actor = (role, id = role) => ({ role, id });
const engineer = actor('engineer'),
  owner = actor('owner'),
  reviewer = actor('reviewer'),
  ci = actor('ci');
const target = 'support.punctuation';
const candidate = (x = {}) => ({
  id: 'rc1',
  revision: 'a'.repeat(40),
  stage: digest('stage'),
  artifact: digest('production'),
  paths: ['site/pages/about.astro'],
  impact: 'copy',
  verifiedCopy: true,
  required: [target],
  ...x,
});
const review = (x = {}) => ({
  candidate: 'rc1',
  ready: true,
  blockers: [],
  targets: [{ id: target, digest: digest('A'), status: 'approved', version: 1 }],
  ...x,
});
const start = (x = {}) => begin('release1', candidate(x), engineer);
function step(s, event, by = engineer, r = review()) {
  return transition(s, { ...event, epoch: s.epoch, candidate: s.current.id }, by, r);
}
const pass = (s, r = review()) =>
  assess(s, r).missing.reduce((p, name) => step(p, { type: 'test', name, result: 'pass', evidence: 'run-1' }, ci), s);
const ok = (s, r = review()) => {
  const t = pass(s, r);
  return step(t, { type: 'authorize', approvalKey: assess(t, r).approvalKey }, owner, r);
};
test('even spelling corrections require the current whole CI, reviewed elements and separate release approval', () => {
  let s = start();
  assert.equal(s.lane, 'copy');
  const checks = assess(s, review()).missing;
  for (const name of ['verify', 'insights-fixture', 'production-parity', 'staging-isolation', 'focused-review'])
    assert.ok(checks.includes(name));
  assert.equal(assess(pass(s), review()).canRelease, false);
  assert.throws(() => step(pass(s), { type: 'authorize' }, engineer));
  assert.equal(assess(ok(s), review()).canRelease, true);
  assert.strictEqual(assess(s, review()).canRelease, false);
});
test('a serious unrelated finding freezes even an already authorized typo and stays full through another build', () => {
  let s = ok(start());
  const old = s;
  s = step(
    s,
    { type: 'finding', key: 'case-1', level: 'serious', note: 'Shared renderer defect discovered' },
    reviewer,
  );
  assert.equal(s.lane, 'full');
  assert.equal(assess(s, review()).canRelease, false);
  assert.ok(assess(s, review()).missing.includes('cross-module-regression'));
  assert.ok(assess(s, review()).missing.includes('verify'));
  assert.throws(() =>
    transition(
      s,
      { type: 'test', candidate: 'rc1', epoch: old.epoch, name: 'verify', result: 'pass', evidence: 'late' },
      ci,
    ),
  );
  assert.throws(() => ok(s));
  assert.throws(() => step(s, { type: 'resolve', key: 'case-1', note: 'ignore' }, engineer));
  s = step(s, {
    type: 'replace',
    build: candidate({ id: 'rc2', revision: 'b'.repeat(40), artifact: digest('fixed'), stage: digest('stage-2') }),
  });
  assert.equal(s.lane, 'full');
  assert.throws(() => ok(s, review({ candidate: 'rc2' })));
  assert.throws(() => step(s, { type: 'resolve', key: 'case-1', note: 'No disposition' }, reviewer));
  s = step(s, { type: 'disposition', key: 'case-1', note: 'Corrected shared renderer and added a regression fixture' });
  s = step(s, { type: 'resolve', key: 'case-1', note: 'Confirmed resolution against the updated fixture' }, reviewer);
  const r = review({ candidate: 'rc2' });
  assert.equal(assess(ok(s, r), r).canRelease, true);
});
test('new incident after earlier full escalation clears all evidence again', () => {
  let s = ok(start({ impact: 'clinical' }));
  const before = s.epoch;
  s = step(s, { type: 'finding', level: 'unknown', key: 'x', note: 'Unexpected disagreement' }, engineer);
  assert.equal(s.epoch, before + 1);
  assert.equal(s.lane, 'full');
  assert.ok(assess(s, review()).missing.length > 4);
  assert.throws(() => step(s, { type: 'downgrade' }));
});
test('only affirmative, bounded editorial evidence may select copy', () => {
  for (const x of [
    { paths: ['content/references/a.yml'] },
    { paths: ['core/algorithms/rules.ts'] },
    { paths: ['.github/workflows/ci.yml'] },
    { paths: ['../unexpected'] },
    { impact: 'unknown' },
    { paths: ['pipeline/seo/index.ts'] },
    { impact: 'privacy' },
  ]) {
    assert.equal(start(x).lane, 'full');
  }
  assert.notEqual(start({ verifiedCopy: false }).lane, 'copy');
  assert.equal(start({ impact: 'ui', paths: ['site/components/button.astro'] }).lane, 'standard');
  assert.throws(() => start({ paths: [] }));
  assert.throws(() => start({ revision: 'main' }));
  assert.throws(() => start({ impact: 'clincial' }));
  assert.throws(() => start({ required: [] }));
});
test('no stale approvals, missing targets or untrusted test writers', () => {
  const s = ok(start());
  for (const r of [
    null,
    review({ ready: false }),
    review({ blockers: ['tx'] }),
    review({ candidate: 'rc2' }),
    review({ targets: [] }),
    review({ targets: [{ ...review().targets[0], version: 2 }] }),
  ])
    assert.equal(assess(s, r).canRelease, false);
  assert.throws(() => step(s, { type: 'test', name: 'verify', result: 'pass', evidence: 'text' }, reviewer));
  assert.throws(() => step(s, { type: 'replace', build: candidate() }));
  const later = step(s, {
    type: 'replace',
    build: candidate({ id: 'rc2', stage: digest('other'), artifact: digest('otherbytes') }),
  });
  assert.equal(assess(later, review({ candidate: 'rc2' })).canRelease, false);
});
test('regression failure is sticky, even after a retry', () => {
  let s = ok(start());
  s = step(s, { type: 'test', name: 'verify', result: 'fail', evidence: 'ci-run-9' }, ci);
  assert.equal(s.lane, 'full');
  assert.equal(s.authorization, null);
  assert.throws(() => ok(s));
  assert.equal(assess(pass(s), review()).canRelease, false);
});
test('no path to approval through skipped, pending or invalid evidence', () => {
  const s = start();
  for (const event of [
    { type: 'test', name: 'verify', result: 'skip', evidence: 'x' },
    { type: 'test', name: 'fake', result: 'pass', evidence: 'x' },
    { type: 'test', name: 'verify', result: 'pass', evidence: '' },
    { type: 'authorize' },
    { type: 'finding', level: 'low', key: 'f', note: ' ' },
  ]) {
    assert.throws(() => step(s, event, event.type === 'test' ? ci : owner));
  }
});
test('a release authorization cannot follow a different artifact or proof set', () => {
  let s = ok(start());
  assert.equal(assess({ ...s, current: { ...s.current, artifact: digest('other') } }, review()).canRelease, false);
  const t = step(s, { type: 'test', name: 'verify', result: 'pass', evidence: 'ci-2' }, ci);
  assert.equal(assess(t, review()).canRelease, false);
});

test('the owner must confirm the specific snapshot displayed, even in the same epoch', () => {
  const s = pass(start());
  const approvalKey = assess(s, review()).approvalKey;
  const newer = step(s, { type: 'test', name: 'verify', result: 'pass', evidence: 'run-2' }, ci);
  assert.throws(() => step(newer, { type: 'authorize', approvalKey }, owner), /stale approval/);
  assert.throws(() => step(s, { type: 'authorize' }, owner), /stale approval/);
  assert.throws(
    () =>
      step(s, { type: 'authorize', approvalKey }, owner, review({ targets: [{ ...review().targets[0], version: 2 }] })),
    /stale approval/,
  );
});
