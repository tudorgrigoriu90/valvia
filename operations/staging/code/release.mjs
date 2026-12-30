// Release policy, not a deployment client. Caller supplies trusted actors, change
// evidence, immutable artifacts and a serialized, protected event stream.
import { createHash } from 'node:crypto';

export function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}
const order = ['copy', 'standard', 'full'];
const policies = [
  ['verify', 'insights-fixture', 'production-parity', 'staging-isolation', 'focused-review'],
  ['affected-journeys', 'responsive-and-keyboard'],
  ['cross-module-regression', 'clinical-impact', 'offline-update', 'second-browser', 'rollback-rehearsal'],
];
const rank = (...lanes) => order[Math.max(...lanes.map((l) => order.indexOf(l)))];
const token = (v) => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/@#-]{0,255}$/.test(v);
const hash = (v) => typeof v === 'string' && /^[0-9a-f]{64}$/.test(v);
const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const note = (s) => typeof s === 'string' && s.trim().length > 0 && s.length <= 1000;
const unique = (list) => Array.isArray(list) && list.length > 0 && new Set(list).size === list.length;
const roles = (actor, ...allowed) =>
  need(token(actor?.id) && allowed.includes(actor.role), 'role or actor is not allowed');
const revisionRE = /^[a-f0-9]{40}$/;
const rootRisks = new Set(['clinical', 'security', 'privacy', 'behavior', 'infrastructure', 'unknown', 'major']);
function copyPath(p) {
  return (
    /^site\/(components|pages|styles)\/[A-Za-z0-9._/-]+\.(astro|css|md)$/.test(p) ||
    /^docs\/[A-Za-z0-9._/-]+\.md$/.test(p)
  );
}
export function classify(build) {
  const b = build;
  need(
    token(b?.id) &&
      typeof b.revision === 'string' &&
      revisionRE.test(b.revision) &&
      hash(b.stage) &&
      hash(b.artifact) &&
      b.stage !== b.artifact,
    'invalid candidate identity',
  );
  need(unique(b.required) && b.required.every(token), 'mandatory review scope missing or ambiguous');
  need(
    unique(b.paths) && b.paths.every((p) => typeof p === 'string' && p.trim().length > 0),
    'supply complete changed path set',
  );
  need([...rootRisks, 'copy', 'ui'].includes(b.impact), 'unknown impact label');
  if (rootRisks.has(b.impact)) return 'full';
  // Paths can raise risk but cannot prove a prose-only change. Positive evidence
  // is an independent semantic check and human judgement, never a diff-size rule.
  if (
    b.paths.some(
      (p) =>
        !copyPath(p) ||
        p.includes('..') ||
        p.includes('//') ||
        /clinical|consent|privacy|analytics|insights|algorithm|atlas|measurement|reference|glossary|evidence|method|target|offline|valve|patient|grade|source|parameter|deploy|safety|security|search|service.?worker|review|release|auth/i.test(
          p,
        ),
    )
  )
    return 'full';
  if (
    b.impact === 'copy' &&
    b.verifiedCopy === true &&
    b.paths.length === 1 &&
    /^(site\/pages\/about\.astro|docs\/[a-zA-Z0-9_-]+\.md)$/.test(b.paths[0])
  )
    return 'copy';
  return 'standard';
}

function checks(lane) {
  need(order.includes(lane), 'invalid regression lane');
  return policies.slice(0, order.indexOf(lane) + 1).flat();
}
function reset(s, lane) {
  s.lane = rank(s.lane, lane);
  s.epoch++;
  s.proofs = {};
  s.authorization = null;
}
function log(s, actor, e) {
  s.events.push({
    number: s.events.length + 1,
    recordedBy: actor.id,
    role: actor.role,
    epoch: s.epoch,
    candidate: s.current.id,
    lane: s.lane,
    entry: structuredClone(e),
  });
  return s;
}
export function begin(release, build, actor) {
  roles(actor, 'engineer');
  need(token(release), 'missing release id');
  const lane = classify(build);
  const s = {
    release,
    current: structuredClone(build),
    lane,
    epoch: 1,
    proofs: {},
    findings: [],
    used: [build.id],
    authorization: null,
    events: [],
  };
  return log(s, actor, { type: 'begin', build });
}

function validReview(s, r) {
  if (
    r?.candidate !== s.current.id ||
    r.ready !== true ||
    !Array.isArray(r.blockers) ||
    r.blockers.length > 0 ||
    !Array.isArray(r.targets)
  )
    return false;
  const ids = new Map();
  for (const t of r.targets) {
    if (
      !token(t?.id) ||
      ids.has(t.id) ||
      !hash(t.digest) ||
      t.issue ||
      !Number.isSafeInteger(t.version) ||
      t.version < 0
    )
      return false;
    ids.set(t.id, t);
    if (t.required !== false && (!s.current.required.includes(t.id) || t.status !== 'approved')) return false;
  }
  return s.current.required.every(
    (id) => ids.has(id) && ids.get(id).required !== false && ids.get(id).status === 'approved',
  );
}
export function assess(s, review) {
  const required = checks(s.lane);
  const missing = required.filter((k) => !token(s.proofs[k]));
  const blockers = s.findings.filter((f) => !f.resolution).map((f) => f.key);
  if (!validReview(s, review)) blockers.push('review-incomplete');
  const ready = missing.length === 0 && blockers.length === 0;
  // A local comparison identifier, not an attestation or a signature.
  const key = ready
    ? digest(JSON.stringify([s.release, s.current, s.lane, s.epoch, s.proofs, s.findings, review]))
    : null;
  const canRelease = ready && s.authorization?.key === key && token(s.authorization?.owner);
  return {
    candidate: s.current.id,
    lane: s.lane,
    epoch: s.epoch,
    required,
    missing,
    blockers,
    ready,
    approvalKey: key,
    canRelease: canRelease === true,
  };
}
function recordTest(s, e, actor) {
  roles(actor, 'ci');
  const accepted = e.result === 'fail' ? checks('full') : checks(s.lane);
  need(accepted.includes(e.name) && token(e.evidence) && ['pass', 'fail'].includes(e.result), 'invalid evidence');
  if (e.result === 'fail') {
    s.findings.push({
      key: 'failed:' + s.epoch + ':' + e.name,
      level: 'serious',
      openedBy: actor.id,
      at: s.current.id,
    });
    reset(s, 'full');
  } else {
    s.proofs[e.name] = e.evidence;
    s.authorization = null;
  }
}
function replaceCandidate(s, e, actor) {
  roles(actor, 'engineer');
  need(!s.used.includes(e.build?.id), 'candidate already used');
  need(
    s.current.required.every((x) => e.build?.required?.includes(x)),
    'required item removed without tombstone',
  );
  reset(s, classify(e.build));
  // Release-wide findings lack a dependency graph. A new build needs
  // confirmation again, even if the previous one had a resolution.
  for (const f of s.findings) {
    delete f.proposal;
    delete f.resolution;
  }
  s.current = structuredClone(e.build);
  s.used.push(s.current.id);
}
export function transition(prior, event, actor, review = null) {
  const negative =
    event?.type === 'finding' || event?.type === 'revoke' || (event?.type === 'test' && event.result === 'fail');
  const late = negative && Number.isSafeInteger(event.epoch) && event.epoch >= 1 && event.epoch < prior.epoch;
  need(event?.candidate === prior.current.id && (event.epoch === prior.epoch || late), 'stale event or candidate');
  const s = structuredClone(prior),
    e = event;
  const found = (k) => s.findings.find((f) => f.key === k);
  switch (e.type) {
    case 'replace':
      replaceCandidate(s, e, actor);
      break;
    case 'review-block': {
      // Internal signal from an atomic ledger write. The target's own issue
      // remains a blocker until engineering handoff and independent re-review.
      roles(actor, 'engineer', 'reviewer');
      need(
        token(e.target) &&
          typeof e.note === 'string' &&
          e.note.trim().length > 0 &&
          e.note.length <= 4000 &&
          ['bounded', 'serious', 'unknown'].includes(e.level),
        'invalid review issue',
      );
      reset(s, e.level === 'bounded' ? 'standard' : 'full');
      break;
    }
    case 'finding':
      roles(actor, 'engineer', 'ci', 'owner', 'reviewer');
      need(
        token(e.key) &&
          !e.key.startsWith('failed:') &&
          !found(e.key) &&
          note(e.note) &&
          ['bounded', 'serious', 'unknown'].includes(e.level),
        'invalid or duplicate finding',
      );
      s.findings.push({ key: e.key, level: e.level, openedBy: actor.id, at: s.current.id });
      reset(s, e.level === 'bounded' ? 'standard' : 'full');
      break;
    case 'test':
      recordTest(s, e, actor);
      break;
    case 'disposition': {
      roles(actor, 'engineer');
      const issue = found(e.key);
      need(issue && !issue.resolution && note(e.note), 'issue and disposition required');
      issue.proposal = { by: actor.id, note: e.note, at: s.current.id };
      reset(s, s.lane);
      break;
    }
    case 'resolve': {
      roles(actor, 'reviewer', 'owner');
      const issue = found(e.key);
      need(issue && !issue.resolution && note(e.note), 'unknown or already resolved issue, or no disposition');
      need(
        issue.proposal?.at === s.current.id && issue.proposal.by !== actor.id,
        'current engineer disposition and independent confirmation required',
      );
      issue.resolution = { id: actor.id, note: e.note, at: s.current.id };
      // Closing a finding never restores an old lane, evidence, or permission.
      reset(s, s.lane);
      break;
    }
    case 'authorize': {
      roles(actor, 'owner');
      const a = assess(s, review);
      need(a.ready, 'mandatory reviews, checks or findings outstanding');
      need(e.approvalKey === a.approvalKey, 'stale approval snapshot');
      s.authorization = { owner: actor.id, key: a.approvalKey };
      break;
    }
    case 'revoke':
      roles(actor, 'owner', 'engineer', 'reviewer', 'ci');
      need(note(e.note), 'withdrawal reason required');
      reset(s, s.lane);
      break;
    default:
      throw new Error('unsupported event');
  }
  return log(s, actor, e);
}
