import { compareText } from '../compare-text';
import { createHash } from 'node:crypto';
import { stableKey } from '../values/topic-rules';
export type Kind =
  'source' | 'frame' | 'structure' | 'label' | 'acquisition' | 'method' | 'figure' | 'edge' | 'quiz' | 'interaction';
export type Status = 'draft' | 'reviewed' | 'held' | 'retired';
export interface ReviewNode {
  id: string;
  kind: Kind;
  payload: unknown;
  dependencies: readonly string[];
  status: Status;
  review?: { digest: string; reviewer: string; date: string };
  publication?: { digest: string; approvedBy: string; date: string };
}
export interface ReviewDecision {
  id: string;
  digest: string;
  status: Status | 'published';
  reviewer: string;
  date: string;
  reason?: string;
}
const kinds: Kind[] = [
  'source',
  'frame',
  'structure',
  'label',
  'acquisition',
  'method',
  'figure',
  'edge',
  'quiz',
  'interaction',
];
export function indexReview(nodes: readonly ReviewNode[]): ReadonlyMap<string, ReviewNode> {
  const map = new Map<string, ReviewNode>();
  for (const n of nodes) {
    if (
      !/^[a-z][a-z0-9-]*:[A-Za-z0-9-]+$/.test(n.id) ||
      map.has(n.id) ||
      !kinds.includes(n.kind) ||
      new Set(n.dependencies).size !== n.dependencies.length
    )
      throw new Error('Invalid review identity: ' + n.id);
    map.set(n.id, n);
  }
  const done = new Set<string>(),
    active = new Set<string>();
  function visit(id: string) {
    if (done.has(id)) return;
    if (active.has(id)) throw new Error('Review dependency cycle: ' + id);
    const n = map.get(id);
    if (!n) throw new Error('Missing review dependency: ' + id);
    active.add(id);
    n.dependencies.forEach(visit);
    active.delete(id);
    done.add(id);
  }
  for (const id of map.keys()) visit(id);
  return map;
}
export function digestRecord(id: string, map: ReadonlyMap<string, ReviewNode>): string {
  const memo = new Map<string, string>();
  function digest(key: string): string {
    const prev = memo.get(key);
    if (prev) return prev;
    const n = map.get(key);
    if (!n) throw new Error('Missing review dependency: ' + key);
    const result = createHash('sha256')
      .update(
        stableKey({
          id: n.id,
          kind: n.kind,
          payload: n.payload,
          dependencies: [...n.dependencies].sort(compareText).map((k) => [k, digest(k)]),
        }),
      )
      .digest('hex');
    memo.set(key, result);
    return result;
  }
  return digest(id);
}
function validPerson(person: string, date: string) {
  return person.trim().length > 0 && /^\d{4}-\d{2}-\d{2}$/.test(date);
}
/** Review exports require exact content and dependency digests. Publication is a separate decision. */
export function acceptDecision(decision: ReviewDecision, map: ReadonlyMap<string, ReviewNode>): ReviewNode {
  const n = map.get(decision.id);
  if (!n || decision.digest !== digestRecord(decision.id, map)) throw new Error('Stale or unknown review decision');
  if (
    !validPerson(decision.reviewer, decision.date) ||
    decision.status === 'published' ||
    !['draft', 'reviewed', 'held', 'retired'].includes(decision.status)
  )
    throw new Error('Invalid clinical review decision');
  const content = { id: n.id, kind: n.kind, payload: n.payload, dependencies: n.dependencies };
  return {
    ...content,
    status: decision.status,
    ...(decision.status === 'reviewed'
      ? { review: { digest: decision.digest, reviewer: decision.reviewer, date: decision.date } }
      : {}),
  };
}
/** Revoked, held, stale or not independently reviewed dependencies fail closed. */
export function isReviewed(id: string, map: ReadonlyMap<string, ReviewNode>): boolean {
  const n = map.get(id);
  return (
    n?.status === 'reviewed' &&
    n.review?.digest === digestRecord(id, map) &&
    validPerson(n.review.reviewer, n.review.date) &&
    n.dependencies.every((key) => isReviewed(key, map))
  );
}
export function isPublished(id: string, map: ReadonlyMap<string, ReviewNode>): boolean {
  const n = map.get(id);
  return (
    !!n?.publication &&
    isReviewed(id, map) &&
    n.publication.digest === digestRecord(id, map) &&
    n.publication.approvedBy === 'ovidiu40k' &&
    validPerson(n.publication.approvedBy, n.publication.date)
  );
}
