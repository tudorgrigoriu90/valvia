// An independent, read-only proposal for changed review scope. A census is not
// complete clinical evidence or a trusted publication manifest. No automation
// may consume this result as authorization.
import { targetDigest } from './manifest.mjs';
import { compareCanonical } from './local-paths.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const token = (x) => typeof x === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:/@#-]{0,255}$/.test(x);
const hash = (x) => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
function effective(census) {
  need(
    census.schema === 'valvia.target-census.v1' &&
      census.publicationEligible === false &&
      census.independentScopeVerified === false &&
      token(census.candidate) &&
      hash(census.stage) &&
      Array.isArray(census.targets) &&
      census.targets.length > 0 &&
      targetDigest('target-census', { entries: census.targets }) === census.graphDigest,
    'invalid or altered target census',
  );
  const nodes = new Map(),
    waiting = new Map(),
    consumers = new Map();
  for (const t of census.targets) {
    need(
      token(t.id) &&
        hash(t.digest) &&
        token(t.scope) &&
        !nodes.has(t.id) &&
        typeof t.required === 'boolean' &&
        Array.isArray(t.dependsOn) &&
        t.dependsOn.every(token) &&
        new Set(t.dependsOn).size === t.dependsOn.length,
      'invalid target identity or dependency set',
    );
    nodes.set(t.id, { target: t });
    waiting.set(t.id, t.dependsOn.length);
    consumers.set(t.id, []);
  }
  const queue = [];
  for (const t of census.targets) {
    if (!t.dependsOn.length) queue.push(nodes.get(t.id));
    for (const dep of t.dependsOn) {
      need(nodes.has(dep), 'missing dependency');
      consumers.get(dep).push(nodes.get(t.id));
    }
  }
  for (const n of queue) {
    const t = n.target;
    n.effective = targetDigest('scope-effective', {
      id: t.id,
      digest: t.digest,
      scope: t.scope,
      required: t.required,
      dependencies: [...t.dependsOn].sort(compareCanonical).map((id) => [id, nodes.get(id).effective]),
    });
    for (const consumer of consumers.get(t.id)) {
      const remaining = waiting.get(consumer.target.id) - 1;
      waiting.set(consumer.target.id, remaining);
      if (!remaining) queue.push(consumer);
    }
  }
  need(queue.length === nodes.size, 'cyclic target graph');
  return nodes;
}

export function validateTargetCensus(census) {
  effective(census);
}

export function compareTargetCensuses(previous, candidate) {
  need(previous.candidate !== candidate.candidate, 'fresh candidate identity required');
  const a = effective(previous),
    b = effective(candidate);
  const added = [],
    changed = [],
    propagated = [],
    removed = [],
    unchanged = [];
  for (const [id, node] of b) {
    const prior = a.get(id);
    if (!prior) added.push(id);
    else if (node.effective === prior.effective) unchanged.push(id);
    else if (
      node.target.digest !== prior.target.digest ||
      node.target.scope !== prior.target.scope ||
      node.target.required !== prior.target.required ||
      JSON.stringify([...node.target.dependsOn].sort(compareCanonical)) !==
        JSON.stringify([...prior.target.dependsOn].sort(compareCanonical))
    )
      changed.push(id);
    else propagated.push(id);
  }
  for (const id of a.keys()) if (!b.has(id)) removed.push(id);
  const affected = [...added, ...changed, ...propagated].sort(compareCanonical);
  return {
    previous: previous.candidate,
    candidate: candidate.candidate,
    previousGraph: previous.graphDigest,
    graph: candidate.graphDigest,
    previousStage: previous.stage,
    stage: candidate.stage,
    added,
    changed,
    propagated,
    removed,
    unchanged,
    proposedRequired: affected.filter((id) => b.get(id).target.required),
    // A disappearance is not an implicit withdrawal or an approval.
    missingTargetsRequireDisposition: removed,
    independentScopeVerified: false,
    publicationEligible: false,
  };
}
