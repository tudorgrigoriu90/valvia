import { methodDigest, publicPreviewMethod, type LoadedMethod } from './atlas';

export interface ReferenceOccurrence {
  key: string;
  topic: string;
  block: string;
  anchor: string;
  path: string;
  title: string;
  heading: string;
  parameter: string;
  label: string;
  ages: string[];
  modalities: string[];
  techniques: string[];
  sources: string[];
  labelled: boolean;
  reviewed: boolean;
}
export interface Binding {
  parameter: string;
  age: 'adult';
  modality: 'Echo';
  route: 'TTE';
  technique: '2D' | 'M-mode';
  views: string[];
  phase: string;
  convention: string;
  source: string;
  alternatives?: boolean;
}
export interface Edge {
  occurrence: ReferenceOccurrence;
  method: LoadedMethod;
}
export interface Join {
  forward: Map<string, Edge[]>;
  reverse: Map<string, Edge[]>;
  gaps: { key: string; parameter: string; reason: string }[];
}
const same = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((x, i) => x === b[i]);
export function publicMethod(entry: LoadedMethod): boolean {
  return (
    publicPreviewMethod(entry) ||
    (entry.method.review.status === 'approved' && entry.method.review.digest === methodDigest(entry.method, entry.svg))
  );
}
/** Only explicit acquisition mappings can create edges; no inference from the parameter name, unit or prose. */
export function joinReferences(
  occurrences: readonly ReferenceOccurrence[],
  bindings: ReadonlyMap<string, Binding>,
  methods: Iterable<LoadedMethod>,
  conventions: ReadonlyMap<string, string>,
): Join {
  const result: Join = { forward: new Map(), reverse: new Map(), gaps: [] };
  const visible = [...methods].filter(publicMethod);
  const known = new Set<string>();
  for (const occurrence of occurrences) {
    if (known.has(occurrence.key)) throw new Error('Duplicate reference occurrence ' + occurrence.key);
    known.add(occurrence.key);
    const binding = bindings.get(occurrence.key);
    const gap = (reason: string) => result.gaps.push({ key: occurrence.key, parameter: occurrence.parameter, reason });
    if (!occurrence.labelled) {
      gap('missing explicit parameter label');
      continue;
    }
    if (!binding) {
      gap(
        visible.some((e) => e.method.parameter === occurrence.parameter)
          ? 'acquisition mapping pending'
          : 'missing method',
      );
      continue;
    }
    if (
      !occurrence.reviewed ||
      binding.parameter !== occurrence.parameter ||
      !same(occurrence.ages, [binding.age]) ||
      !same(occurrence.modalities, [binding.modality]) ||
      occurrence.techniques.some((x) => x !== 'TTE') ||
      !same(occurrence.sources, [binding.source])
    ) {
      gap('incompatible scope or source edition');
      continue;
    }
    const matches = visible.filter(
      ({ method }) =>
        method.parameter === binding.parameter &&
        same([method.age], [binding.age]) &&
        same([method.modality], [binding.modality]) &&
        same([method.route], [binding.route]) &&
        method.technique === binding.technique &&
        same(method.requiredViews, binding.views) &&
        method.phase === binding.phase &&
        conventions.get(method.id) === binding.convention &&
        method.evidence.some((e) => e.source === binding.source),
    );
    if (matches.length === 0) {
      gap('no eligible public method');
      continue;
    }
    if (matches.length > 1 && !binding.alternatives) {
      gap('ambiguous acquisition mapping');
      continue;
    }
    const edges = matches
      .sort((a, b) => a.method.id.localeCompare(b.method.id))
      .map((method) => ({ occurrence, method }));
    result.forward.set(occurrence.key, edges);
    for (const edge of edges) {
      const id = edge.method.method.id;
      const all = result.reverse.get(id) ?? [];
      all.push(edge);
      result.reverse.set(id, all);
    }
  }
  for (const key of bindings.keys())
    if (!known.has(key)) throw new Error('Mapped reference occurrence missing: ' + key);
  return result;
}
