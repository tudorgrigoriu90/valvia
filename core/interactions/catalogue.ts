import { LESIONS, lesion, parsePair, type Lesion } from './model';

export type CataloguePair = readonly [Lesion, Lesion];
export interface Selection {
  lesions: Lesion[];
  pair?: CataloguePair;
  /** Which direction to assess, not an inferred clinical effect. Legacy target semantics retained. */
  target?: Lesion;
  error?: string;
}
const order = LESIONS.map(([id]) => id);
const canonical = (ids: Iterable<Lesion>) => {
  const selected = new Set(ids);
  return order.filter((id) => selected.has(id));
};
export function catalogueKey(a: Lesion, b: Lesion): string | undefined {
  if (a === b) return undefined;
  return canonical([a, b]).join('+');
}
export function allCataloguePairs(ids: Iterable<Lesion> = order): CataloguePair[] {
  const sorted = canonical(ids);
  return sorted.flatMap((a, i) => sorted.slice(i + 1).map((b) => [a, b] as const));
}
const failure = (): Selection => ({
  lesions: [],
  error: 'Choose valid lesions and an active pair within the selection.',
});
function parseList(raw: string): Lesion[] | undefined {
  const items = raw.split(',').map(lesion);
  return items.every((x): x is Lesion => x !== undefined) ? items : undefined;
}
export function parseSelection(params: URLSearchParams): Selection {
  const raw = params.getAll('lesions'),
    pairs = params.getAll('pair');
  const legacy = params.has('target') || params.has('coexisting');
  if (raw.length > 1 || pairs.length > 1 || (legacy && (raw.length || pairs.length))) return failure();
  if (legacy) {
    const parsed = parsePair(params);
    if (parsed.error || !parsed.target) return failure();
    const lesions = canonical(parsed.coexisting ? [parsed.target, parsed.coexisting] : [parsed.target]);
    const pair = allCataloguePairs(lesions)[0];
    return { lesions, target: parsed.target, ...(pair ? { pair } : {}) };
  }
  if (!raw.length) return pairs.length ? failure() : { lesions: [] };
  const ids = parseList(raw[0] ?? '');
  if (!ids) return failure();
  const lesions = canonical(ids);
  let pair = allCataloguePairs(lesions)[0];
  if (pairs.length) {
    const active = parseList(pairs[0] ?? '');
    if (active?.length !== 2 || new Set(active).size !== 2 || active.some((id) => !lesions.includes(id)))
      return failure();
    pair = allCataloguePairs(active)[0];
  }
  return { lesions, ...(pair ? { pair } : {}) };
}
export function setSelection(previous: Selection, ids: Iterable<Lesion>): Selection {
  const lesions = canonical(ids);
  const pair = previous.pair?.every((id) => lesions.includes(id)) ? previous.pair : allCataloguePairs(lesions)[0];
  return { lesions, ...(pair ? { pair } : {}) };
}
export function selectionParams(state: Selection): URLSearchParams {
  const params = new URLSearchParams();
  if (state.target && state.lesions.length <= 2 && state.lesions.includes(state.target)) {
    params.set('target', state.target);
    const modifier = state.lesions.find((id) => id !== state.target);
    if (modifier) params.set('coexisting', modifier);
  } else {
    if (state.lesions.length) params.set('lesions', canonical(state.lesions).join(','));
    if (state.pair) params.set('pair', canonical(state.pair).join(','));
  }
  return params;
}
