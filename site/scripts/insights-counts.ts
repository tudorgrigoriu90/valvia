import type { LookupDetail, ResultDetail } from './insights-search';
type Metric = 'search' | 'zero' | 'selected' | 'open';
type Destination = ResultDetail['destination'];
type Code = LookupDetail['topic'] | Destination;

export function makeCounters(origin: string, version: string, allowed: () => boolean) {
  // No counter map, timer or outgoing request exists before permission.
  let pending: Map<Metric, Map<Code, number>> | undefined;
  let requests: Set<AbortController> | undefined;
  let timer: number | undefined;
  let selection = false;
  function clear() {
    selection = false;
    window.clearTimeout(timer);
    timer = undefined;
    pending = undefined;
    requests?.forEach((controller) => {
      controller.abort();
    });
    requests = undefined;
  }
  function flush() {
    window.clearTimeout(timer);
    timer = undefined;
    if (!pending) return;
    const batch = pending;
    pending = undefined;
    for (const [metric, entries] of batch) {
      for (const [code, count] of entries) {
        if (!navigator.onLine || !allowed()) {
          clear();
          return;
        }
        const controller = new AbortController();
        const active = (requests ??= new Set<AbortController>());
        active.add(controller);
        // One marginal cell per request, with no search/destination pairs.
        // Delivery is best effort. Never save, report failures or replay.
        const timeout = window.setTimeout(() => {
          controller.abort();
        }, 8000);
        void fetch(origin + '/v1/count', {
          method: 'POST',
          mode: 'cors',
          credentials: 'omit',
          cache: 'no-store',
          redirect: 'error',
          referrerPolicy: 'no-referrer',
          keepalive: true,
          signal: controller.signal,
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ version, metric, code, count }),
        })
          .catch(() => undefined)
          .finally(() => {
            window.clearTimeout(timeout);
            active.delete(controller);
          });
      }
    }
  }
  function add(metric: Metric, code: Code) {
    const buffer = (pending ??= new Map<Metric, Map<Code, number>>());
    const cells = buffer.get(metric) ?? new Map<Code, number>();
    const count = (cells.get(code) ?? 0) + 1;
    cells.set(code, count);
    buffer.set(metric, cells);
    timer ??= window.setTimeout(flush, 1500);
    if (count >= 20) flush();
  }
  function permitted() {
    return document.visibilityState === 'visible' && navigator.onLine && allowed();
  }
  function lookup(detail?: LookupDetail) {
    selection = false;
    if (!permitted() || !detail || typeof detail.zero !== 'boolean') return;
    const { topic, zero } = detail;
    if (!['lavi', 'lvot-vti', 'unknown'].includes(topic)) return;
    add('search', topic);
    if (zero) add('zero', topic);
    selection = !zero;
  }
  function destination(kind: 'selected' | 'open', value?: Destination) {
    if (!permitted() || (value !== 'reference' && value !== 'atlas')) return;
    if (kind === 'selected') {
      if (!selection) return;
      selection = false;
    }
    add(kind, value);
  }
  return { clear, flush, lookup, destination, permitted };
}
